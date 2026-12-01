export const FORMATTED_ARTICLES_MD_KEY = 'formatted_articles_md_v1';

const JUNK_LINE_RE =
  /^(accept all cookies|cookie settings|manage preferences|subscribe to our newsletter|sign up for|follow us on|share this article|read more:)/i;

export function getArticleCacheKey(article) {
  return (article?.canonicalUrl || article?.url || '').trim();
}

export function loadFormattedArticleCache(article) {
  const key = getArticleCacheKey(article);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(FORMATTED_ARTICLES_MD_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map?.[key] || null;
  } catch {
    return null;
  }
}

export function saveFormattedArticleCache(article, payload) {
  const key = getArticleCacheKey(article);
  if (!key || !payload?.markdown) return;
  try {
    const raw = localStorage.getItem(FORMATTED_ARTICLES_MD_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(map);
    if (keys.length > 60) {
      delete map[keys[0]];
    }
    map[key] = { ...payload, cachedAt: new Date().toISOString() };
    localStorage.setItem(FORMATTED_ARTICLES_MD_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

export function slugifySectionHeading(text = '') {
  return (
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

export function extractH2Headings(markdown = '') {
  const headings = [];
  const seen = new Set();
  for (const line of String(markdown).split('\n')) {
    const m = line.match(/^##\s+(.+)$/);
    if (!m) continue;
    const text = m[1].replace(/[*_`]/g, '').trim();
    if (!text) continue;
    const id = slugifySectionHeading(text);
    if (seen.has(id)) continue;
    seen.add(id);
    headings.push({ text, id });
  }
  return headings;
}

/**
 * Layer C: Deterministic Rule-Based Formatter (0ms, $0 cost, always available)
 */
export function formatRuleBasedMarkdown(rawMarkdown = '', title = '') {
  const rawBlocks = String(rawMarkdown)
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .filter((b) => !JUNK_LINE_RE.test(b))
    .filter(
      (b) =>
        !title ||
        b.replace(/^#+\s*/, '').trim().toLowerCase() !== title.trim().toLowerCase()
    );

  if (rawBlocks.length === 0) return rawMarkdown;

  // Auto-bold lead-in labels before colons
  const labeledBlocks = rawBlocks.map((block) => {
    if (
      block.startsWith('#') ||
      block.startsWith('```') ||
      block.startsWith('|') ||
      block.startsWith('![')
    ) {
      return block;
    }
    return block
      .split('\n')
      .map((line) =>
        line.replace(
          /^(- |\d+\. )?([A-Z][A-Za-z0-9\s/-]{2,42}):(\s+)/,
          (_, prefix = '', label, space) =>
            `${prefix}**${label.trim()}:**${space}`
        )
      )
      .join('\n');
  });

  // Group 3+ consecutive short blurbs (< 220 chars) into clean bullet lists
  const grouped = [];
  let i = 0;
  while (i < labeledBlocks.length) {
    const cur = labeledBlocks[i];
    const isShortBlurb =
      !cur.startsWith('#') &&
      !cur.startsWith('- ') &&
      !cur.startsWith('>') &&
      !cur.startsWith('```') &&
      !cur.startsWith('|') &&
      !cur.startsWith('![') &&
      cur.length < 220;

    if (isShortBlurb) {
      let j = i;
      while (
        j < labeledBlocks.length &&
        !labeledBlocks[j].startsWith('#') &&
        !labeledBlocks[j].startsWith('- ') &&
        !labeledBlocks[j].startsWith('>') &&
        !labeledBlocks[j].startsWith('```') &&
        !labeledBlocks[j].startsWith('|') &&
        !labeledBlocks[j].startsWith('![') &&
        labeledBlocks[j].length < 220
      ) {
        j += 1;
      }
      if (j - i >= 3) {
        grouped.push(
          labeledBlocks
            .slice(i, j)
            .map((b) => `- ${b}`)
            .join('\n')
        );
        i = j;
        continue;
      }
    }
    grouped.push(cur);
    i += 1;
  }

  // Generate top Quick Summary callout from first 2 high-signal sentences
  const candidateSentences = [];
  for (const b of grouped) {
    if (
      b.startsWith('#') ||
      b.startsWith('![') ||
      b.startsWith('```') ||
      b.startsWith('|') ||
      b.startsWith('>')
    ) {
      continue;
    }
    const clean = b.replace(/^-\s+/gm, '').replace(/\s+/g, ' ').trim();
    const parts = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length >= 25);
    for (const s of parts) {
      candidateSentences.push(s);
      if (candidateSentences.length >= 2) break;
    }
    if (candidateSentences.length >= 2) break;
  }

  const summaryText =
    candidateSentences.join(' ').slice(0, 320) || title || 'Article summary.';
  const hasTopCallout = grouped[0]?.startsWith('> **');

  const finalBlocks = hasTopCallout
    ? grouped
    : [`> **Quick Summary:** ${summaryText}`, ...grouped];

  return finalBlocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function hasConfiguredAiKey(settings) {
  if (!settings || settings.aiProvider === 'free') return false;
  if (settings.aiProvider === 'google') return Boolean(settings.google?.apiKey?.trim());
  if (settings.aiProvider === 'groq') return Boolean(settings.groq?.apiKey?.trim());
  if (settings.aiProvider === 'openrouter') {
    return Boolean(settings.openrouter?.apiKey?.trim());
  }
  return false;
}

/**
 * Layer B: Free LLM Editorial Formatter (OpenRouter :free / Google AI Studio / Groq)
 */
export async function formatArticleWithFreeLlm(
  { url, canonicalUrl, title, markdown },
  settings
) {
  const cacheTarget = { url, canonicalUrl };
  const cached = loadFormattedArticleCache(cacheTarget);
  if (cached?.isAiFormatted && cached?.markdown) {
    return { ...cached, fromCache: true };
  }

  if (!hasConfiguredAiKey(settings)) {
    return null;
  }

  const prompt = `You are a technical editorial formatter. Transform the extracted article below into clean, publication-grade GitHub-Flavored Markdown (GFM).

STRICT FACTUAL CONTRACT:
- ZERO HALLUCINATION: Use ONLY facts, numbers, quotes, and statements present in the source text. NEVER invent facts, URLs, or claims.
- Preserve 100% of the original meaning.

REQUIRED MARKDOWN STRUCTURE:
1. Start with a crisp callout block:
> **Key Takeaway:** <2-3 plain-English sentences summarizing the core point>
2. Organize the body into 3-5 logical \`## Section Headings\`.
3. Keep paragraphs short and scannable (max 3-4 lines each).
4. Convert feature lists, steps, specs, or comparisons into bullet points with **bold lead-ins** (e.g., \`- **Zero Data Retention:** ...\`).
5. When comparing pricing, specs, or benchmarks, format them as a clean Markdown table.
6. Highlight key stats, tools, or technical terms in **bold** or inline \`code\`.
7. Preserve any valid image links (\`![alt](url)\`) and code snippets in fenced code blocks.
8. End with a short \`## Bottom Line\` section (2-3 concise bullets).
9. Return ONLY the formatted Markdown (no outer \`\`\`markdown wrapper).

TITLE: ${title}
SOURCE MARKDOWN:
${String(markdown || '').slice(0, 7500)}`;

  try {
    let rawOutput = '';

    if (settings.aiProvider === 'google' && settings.google?.apiKey?.trim()) {
      const model = settings.google?.model?.trim() || 'gemini-3.8-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(settings.google.apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 2500,
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
          max_tokens: 2500,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        rawOutput = data?.choices?.[0]?.message?.content || '';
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
          'HTTP-Referer':
            typeof window !== 'undefined' ? window.location.origin : '',
          'X-Title': 'AI & Tech Intel Radar',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 2500,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        rawOutput = data?.choices?.[0]?.message?.content || '';
      }
    }

    const cleaned = rawOutput
      .trim()
      .replace(/^```markdown\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    if (!cleaned || cleaned.length < 60) {
      return null;
    }

    const result = {
      mode: settings.aiProvider,
      isAiFormatted: true,
      markdown: cleaned,
      headings: extractH2Headings(cleaned),
    };
    saveFormattedArticleCache(cacheTarget, result);
    return result;
  } catch {
    return null;
  }
}
