export const CLEAN_MD_CACHE_KEY = 'clean_markdown_cache_v1';

export function loadCleanMarkdownCache(url) {
  if (!url) return null;
  try {
    const raw = localStorage.getItem(CLEAN_MD_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map?.[url] || null;
  } catch {
    return null;
  }
}

function saveCleanMarkdownCache(url, payload) {
  if (!url || !payload) return;
  try {
    const raw = localStorage.getItem(CLEAN_MD_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[url] = payload;
    localStorage.setItem(CLEAN_MD_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

export function formatLocalCleanMarkdown(markdown = '', title = '') {
  const blocks = String(markdown)
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) return markdown;

  // Bold lead-in phrases before colons in paragraphs/list items
  const formattedBlocks = blocks.map((block) => {
    if (block.startsWith('#') || block.startsWith('```') || block.startsWith('|') || block.startsWith('![')) {
      return block;
    }
    return block
      .split('\n')
      .map((line) =>
        line.replace(
          /^(- |\d+\. )?([A-Z][A-Za-z0-9\s/-]{2,42}):(\s+)/,
          (_, prefix = '', label, space) => `${prefix}**${label.trim()}:**${space}`
        )
      )
      .join('\n');
  });

  // Group 3+ consecutive short paragraphs into bullet points
  const grouped = [];
  let i = 0;
  while (i < formattedBlocks.length) {
    const cur = formattedBlocks[i];
    const isShortPara =
      !cur.startsWith('#') &&
      !cur.startsWith('- ') &&
      !cur.startsWith('>') &&
      !cur.startsWith('```') &&
      !cur.startsWith('|') &&
      !cur.startsWith('![') &&
      cur.length < 220;

    if (isShortPara) {
      let j = i;
      while (
        j < formattedBlocks.length &&
        !formattedBlocks[j].startsWith('#') &&
        !formattedBlocks[j].startsWith('- ') &&
        !formattedBlocks[j].startsWith('>') &&
        !formattedBlocks[j].startsWith('```') &&
        !formattedBlocks[j].startsWith('|') &&
        !formattedBlocks[j].startsWith('![') &&
        formattedBlocks[j].length < 220
      ) {
        j += 1;
      }
      if (j - i >= 3) {
        grouped.push(
          formattedBlocks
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

  const firstPara =
    grouped.find(
      (b) =>
        !b.startsWith('#') &&
        !b.startsWith('![') &&
        !b.startsWith('```') &&
        !b.startsWith('>')
    ) || title;

  const tldr = firstPara
    .replace(/^-\s+/gm, '')
    .split(/(?<=[.!?])\s+/)[0]
    .slice(0, 220);

  const hasTldrAlready = grouped[0]?.startsWith('> **TL;DR');
  const finalBlocks = hasTldrAlready
    ? grouped
    : [`> **TL;DR:** ${tldr}`, ...grouped];

  return finalBlocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function generateCleanMarkdown({ url, title, markdown }, settings) {
  const cached = loadCleanMarkdownCache(url);
  if (cached?.markdown) return cached;

  const localMd = formatLocalCleanMarkdown(markdown, title);
  const localResult = {
    mode: 'free',
    markdown: localMd,
  };

  if (!settings || settings.aiProvider === 'free') {
    saveCleanMarkdownCache(url, localResult);
    return localResult;
  }

  const prompt = `Reformat the following extracted article into clean, structured GitHub-Flavored Markdown (GFM).
STRICT RULES:
- Use ONLY facts, numbers, and statements present in the source text below. NEVER invent facts or links.
- Add a concise \`> **Key Takeaway:** ...\` callout at the top.
- Organize into clear \`##\` sections, **bold key terms**, and \`-\` bullet lists where helpful.
- Preserve all valid image Markdown \`![...](...)\` and code blocks as-is.
- Return ONLY the reformatted Markdown text (no wrapping code fences).

TITLE: ${title}
SOURCE MARKDOWN:
${String(markdown || '').slice(0, 6500)}`;

  try {
    let aiMd = '';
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
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        aiMd = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
        aiMd = data?.choices?.[0]?.message?.content || '';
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
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        aiMd = data?.choices?.[0]?.message?.content || '';
      }
    }

    const cleaned = aiMd
      .trim()
      .replace(/^```markdown\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    if (!cleaned || cleaned.length < 40) {
      saveCleanMarkdownCache(url, localResult);
      return localResult;
    }

    const result = {
      mode: settings.aiProvider,
      markdown: cleaned,
    };
    saveCleanMarkdownCache(url, result);
    return result;
  } catch {
    saveCleanMarkdownCache(url, localResult);
    return localResult;
  }
}
