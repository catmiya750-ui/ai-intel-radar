import { hasConfiguredAiKey } from '../services/articleMarkdownFormatter';

export const PAPER_BREAKDOWN_CACHE_KEY = 'nous_paper_breakdown_cache_v1';

export function findGithubRepoUrls(text = '') {
  if (!text) return [];
  const matches = String(text).match(/https?:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+/gi) || [];
  const cleaned = matches.map((u) => u.replace(/[).,;\]'"]+$/, ''));
  return Array.from(new Set(cleaned));
}

export function isResearchPaperItem(item = {}) {
  if (!item) return false;
  if (item.isResearchPaper) return true;
  if (item.sourceType === 'Research Preprint') return true;
  const url = String(item.url || '').toLowerCase();
  const src = String(item.source || item.publisher || '').toLowerCase();
  return (
    url.includes('arxiv.org') ||
    url.includes('huggingface.co/papers') ||
    src.includes('arxiv') ||
    src.includes('hugging face')
  );
}

export function loadPaperBreakdownCache(url) {
  if (!url) return null;
  try {
    const raw = localStorage.getItem(PAPER_BREAKDOWN_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map?.[url] || null;
  } catch {
    return null;
  }
}

export function savePaperBreakdownCache(url, breakdown) {
  if (!url || !breakdown) return;
  try {
    const raw = localStorage.getItem(PAPER_BREAKDOWN_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[url] = breakdown;
    localStorage.setItem(PAPER_BREAKDOWN_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function buildDeterministicPaperBreakdown(paper, text, repoUrls) {
  const clean = String(text || paper?.abstract || paper?.description || '')
    .replace(/[#*_`>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  const problem =
    sentences.find((s) => /\b(challenge|problem|limit|bottleneck|struggle|however|address)\b/i.test(s)) ||
    sentences[0] ||
    `Addresses key challenges described in "${paper?.title || 'this paper'}".`;

  const approach =
    sentences.find((s) => /\b(propose|introduce|present|method|architecture|framework|train|design)\b/i.test(s)) ||
    sentences[1] ||
    sentences[0] ||
    'Proposes a structured methodology evaluated on standard benchmarks.';

  const keyResult =
    sentences.find((s) => /\b(outperform|achieve|improv|result|accurac|speed|reduce|state-of-the-art|%)\b/i.test(s)) ||
    sentences[sentences.length - 1] ||
    'Demonstrates empirical improvements over baseline approaches.';

  const resources =
    repoUrls.length > 0
      ? `Code repository: ${repoUrls.join(', ')}`
      : `Paper link: ${paper?.url || 'Available on arXiv / Hugging Face'}`;

  return { problem, approach, keyResult, resources, repoUrls };
}

async function callBreakdownLlm(prompt, settings) {
  try {
    if (settings.aiProvider === 'google' && settings.google?.apiKey?.trim()) {
      const model = settings.google?.model?.trim() || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(settings.google.apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      }
    } else if (settings.aiProvider === 'groq' && settings.groq?.apiKey?.trim()) {
      const model = settings.groq?.model?.trim() || 'llama-3.3-70b-versatile';
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.groq.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return data?.choices?.[0]?.message?.content?.trim() || '';
      }
    } else if (
      settings.aiProvider === 'openrouter' &&
      settings.openrouter?.apiKey?.trim()
    ) {
      const model = settings.openrouter?.model?.trim() || 'openrouter/free';
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.openrouter.apiKey.trim()}`,
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : '',
          'X-Title': 'Nous',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return data?.choices?.[0]?.message?.content?.trim() || '';
      }
    }
  } catch {
    // Fall back to deterministic breakdown
  }
  return '';
}

export async function generatePaperBreakdown({ paper = {}, text = '', settings = {} } = {}) {
  const cached = loadPaperBreakdownCache(paper.url);
  if (cached) return cached;

  const combinedText = `${paper.abstract || ''} ${paper.description || ''} ${text || ''}`;
  const repoUrls = findGithubRepoUrls(combinedText);
  const fallback = buildDeterministicPaperBreakdown(paper, combinedText, repoUrls);

  let result = fallback;
  if (hasConfiguredAiKey(settings) && combinedText.trim()) {
    const prompt = `Break down this research paper into 4 concise, plain-English fields using ONLY the text below.
Title: ${paper.title || ''}
Text: ${combinedText.slice(0, 8000)}

Return ONLY a JSON object with keys: "problem", "approach", "keyResult", "resources".`;
    const raw = await callBreakdownLlm(prompt, settings);
    try {
      const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.problem && parsed?.approach && parsed?.keyResult) {
        result = {
          problem: String(parsed.problem).trim(),
          approach: String(parsed.approach).trim(),
          keyResult: String(parsed.keyResult).trim(),
          resources: String(parsed.resources || fallback.resources).trim(),
          repoUrls,
        };
      }
    } catch {
      // Keep deterministic fallback
    }
  }

  savePaperBreakdownCache(paper.url, result);
  return result;
}
