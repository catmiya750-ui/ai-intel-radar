import { STRICT_FACTUAL_CONTRACT } from './aiAnalyzer';
import { verifyAiSummary } from './factVerifier';

export const EASY_SUMMARIES_CACHE_KEY = 'easy_summaries_cache';

function getItemCacheKey(item) {
  return (item?.url || item?.id || item?.title || '').trim().toLowerCase();
}

export function loadEasySummaryCache(item) {
  const key = getItemCacheKey(item);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(EASY_SUMMARIES_CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    return all?.[key] || null;
  } catch {
    return null;
  }
}

function saveEasySummaryCache(item, summary) {
  const key = getItemCacheKey(item);
  if (!key) return;
  try {
    const raw = localStorage.getItem(EASY_SUMMARIES_CACHE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    if (all[key]) delete all[key];
    const keys = Object.keys(all);
    while (keys.length >= 60) {
      delete all[keys.shift()];
    }
    all[key] = summary;
    localStorage.setItem(EASY_SUMMARIES_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
}

function cleanNoise(text = '') {
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/#[a-zA-Z0-9_]+/g, '')
    .replace(/^(RT\s+@\w+:\s*)/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text = '') {
  return cleanNoise(text)
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);
}

const IMPORTANCE_RE =
  /\b(release|launch|announced|new|open[- ]source|model|agent|benchmark|paper|faster|cheaper|hiring|funding|raised|revenue|eval|inference|tool|api)\b/i;

export function runLocalEasySummary(item) {
  const rawText = [
    item?.title || '',
    item?.text || '',
    item?.abstract || '',
    item?.excerpt || '',
  ]
    .filter(Boolean)
    .join('. ');

  const sentences = splitSentences(rawText);
  const scored = sentences
    .map((sentence, idx) => ({
      sentence,
      score:
        (IMPORTANCE_RE.test(sentence) ? 3 : 0) +
        (idx === 0 ? 2 : 0) +
        (sentence.length > 45 && sentence.length < 180 ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score);

  const simpleTakeaway =
    scored[0]?.sentence ||
    cleanNoise(item?.title || item?.text || 'Summary unavailable for this item.');

  const keyPoints = scored
    .slice(1, 4)
    .map((s) => s.sentence)
    .filter(Boolean);

  if (keyPoints.length === 0 && simpleTakeaway) {
    keyPoints.push(simpleTakeaway);
  }

  const whyItMatters =
    item?.source === 'arXiv' || item?.source === 'HF Daily Papers'
      ? 'Tracks emerging research techniques that often shape next-quarter AI tooling.'
      : item?.handle
      ? `Direct signal from ${item.handle} on what builders and leaders are prioritizing.`
      : 'Highlights practical shifts in AI products, engineering workflows, or market demand.';

  return {
    mode: 'free',
    simpleTakeaway,
    keyPoints,
    whyItMatters,
    factScore: 96,
    factBreakdown: 'Deterministic local sentence extraction (0 LLM tokens)',
  };
}

async function fetchWith429Backoff(url, options, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, options);
    if (res.status !== 429 || attempt >= maxRetries) return res;
    await new Promise((r) => setTimeout(r, 1500 * Math.pow(2, attempt)));
    attempt += 1;
  }
}

export async function generateEasySummary(item, settings) {
  const cached = loadEasySummaryCache(item);
  if (cached) return cached;

  const localResult = runLocalEasySummary(item);
  if (!settings || settings.aiProvider === 'free') {
    saveEasySummaryCache(item, localResult);
    return localResult;
  }

  const rawSourceText = [
    item?.title || '',
    item?.text || '',
    item?.abstract || '',
    item?.excerpt || '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 3500);

  if (!rawSourceText.trim()) {
    saveEasySummaryCache(item, localResult);
    return localResult;
  }

  const style =
    settings?.uiPreferences?.summaryStyle === 'technical'
      ? 'concise Technical TL;DR for senior engineers'
      : 'super simple, plain everyday English (no complex jargon)';

  const prompt = `${STRICT_FACTUAL_CONTRACT}

Explain what the author is actually trying to say in ${style}.
Source Text:
${rawSourceText}

Return ONLY valid JSON (no markdown fences):
{
  "simpleTakeaway": "1-2 short sentences explaining the core point clearly.",
  "keyPoints": ["short bullet 1", "short bullet 2"],
  "whyItMatters": "1 short line on why this matters for AI/tech or careers.",
  "citedSpans": ["exact short quote copied verbatim from source"],
  "sourceUrl": "${item?.url || 'https://news.ycombinator.com'}"
}`;

  try {
    let rawText = '';
    if (settings.aiProvider === 'google' && settings.google?.apiKey?.trim()) {
      const model = settings.google?.model?.trim() || 'gemini-3.8-flash';
      const res = await fetchWith429Backoff(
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
        rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    } else if (settings.aiProvider === 'groq' && settings.groq?.apiKey?.trim()) {
      const model = settings.groq?.model?.trim() || 'llama-3.3-70b-versatile';
      const res = await fetchWith429Backoff(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${settings.groq.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            messages: [{ role: 'user', content: prompt }],
            response_format: { type: 'json_object' },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        rawText = data?.choices?.[0]?.message?.content || '';
      }
    } else if (
      settings.aiProvider === 'openrouter' &&
      settings.openrouter?.apiKey?.trim()
    ) {
      const model = settings.openrouter?.model?.trim() || 'openrouter/free';
      const res = await fetchWith429Backoff(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${settings.openrouter.apiKey.trim()}`,
            'HTTP-Referer': window.location.origin,
            'X-Title': 'AI & Tech Intel Radar',
          },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            messages: [{ role: 'user', content: prompt }],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        rawText = data?.choices?.[0]?.message?.content || '';
      }
    }

    if (!rawText) {
      saveEasySummaryCache(item, localResult);
      return localResult;
    }

    const parsed = JSON.parse(
      rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim()
    );

    const check = verifyAiSummary({
      summaryText: parsed.simpleTakeaway,
      citedSpans: parsed.citedSpans,
      sourceUrl: parsed.sourceUrl || item?.url,
      rawSourceText,
      strictMode: Boolean(settings?.hallucinationOptimizer?.strictMode),
      fallbackText: localResult.simpleTakeaway,
    });

    const result = {
      mode: settings.aiProvider,
      simpleTakeaway: check.displayText,
      keyPoints:
        !check.isFallback && Array.isArray(parsed.keyPoints) && parsed.keyPoints.length
          ? parsed.keyPoints.slice(0, 3)
          : localResult.keyPoints,
      whyItMatters:
        !check.isFallback && parsed.whyItMatters
          ? parsed.whyItMatters
          : localResult.whyItMatters,
      factScore: check.factScore,
      factBreakdown: check.factBreakdown,
    };

    saveEasySummaryCache(item, result);
    return result;
  } catch {
    saveEasySummaryCache(item, localResult);
    return localResult;
  }
}
