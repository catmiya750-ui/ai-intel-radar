import { hasConfiguredAiKey } from '../../services/articleMarkdownFormatter';

function slugifyTitle(title = '') {
  return (
    String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'paper'
  );
}

export function exportPaperNotesMarkdown(paper = {}, highlights = []) {
  const lines = [
    `# Study Notes: ${paper.title || 'Untitled Paper'}`,
    '',
    `- **Authors:** ${(paper.authors || []).join(', ') || 'Unknown'}`,
    `- **Year:** ${paper.year || 'N/A'}`,
    `- **License:** ${paper.license || 'Open Access'}`,
  ];

  if (paper.doi) lines.push(`- **DOI:** https://doi.org/${paper.doi}`);
  if (paper.landingUrl || paper.url) {
    lines.push(`- **Link:** ${paper.landingUrl || paper.url}`);
  }

  lines.push('', `## Highlights & Notes (${highlights.length})`, '');

  if (highlights.length === 0) {
    lines.push('_No highlights or notes saved for this paper yet._');
  } else {
    for (const hl of highlights) {
      const tag = hl.color ? `[${hl.color.toUpperCase()}] ` : '';
      lines.push(`> ${tag}${hl.text}`);
      if (hl.note && hl.note.trim()) {
        lines.push(`- **Note:** ${hl.note.trim()}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function downloadPaperNotes(paper = {}, highlights = []) {
  const md = exportPaperNotesMarkdown(paper, highlights);
  const slug = slugifyTitle(paper.title);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nous-notes-${slug}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function callHelperLlm(prompt, settings) {
  try {
    if (settings?.aiProvider === 'google' && settings.google?.apiKey?.trim()) {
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
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      }
    } else if (settings?.aiProvider === 'groq' && settings.groq?.apiKey?.trim()) {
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
      settings?.aiProvider === 'openrouter' &&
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
    // Fall back to deterministic local extraction
  }
  return '';
}

function deterministicPaperHelper({ mode, selectedText, paper, fullText }) {
  const source = String(selectedText || fullText || paper?.abstract || '')
    .replace(/[#*_`>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const sentences = source
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  if (mode === 'selection' && selectedText) {
    return `Plain-English breakdown of selected passage:\n• ${selectedText.trim()}\n• Context: This section discusses ${
      sentences[0]?.slice(0, 140) || paper?.title || 'the core method'
    }.`;
  }

  if (mode === 'terms') {
    const terms = Array.from(
      new Set(
        (source.match(/\b[A-Z][A-Za-z0-9-]{2,}\b/g) || []).filter(
          (w) => !['The', 'This', 'That', 'These', 'With', 'From'].includes(w)
        )
      )
    ).slice(0, 6);
    const termLines = terms.map((t) => {
      const hit = sentences.find((s) => s.includes(t));
      return `• **${t}**: ${hit ? hit.slice(0, 160) : 'Key concept referenced in this paper.'}`;
    });
    return termLines.length > 0
      ? termLines.join('\n')
      : 'No specialized acronyms detected in the abstract.';
  }

  if (mode === 'prereqs') {
    const intro = sentences.slice(0, 2);
    return intro.length > 0
      ? `Before reading further, keep this background in mind:\n${intro.map((s) => `• ${s}`).join('\n')}`
      : 'Familiarity with the paper title topic and standard ML evaluation metrics is helpful.';
  }

  // 'summarize'
  const picks = sentences.slice(0, 3);
  return picks.length > 0
    ? picks.map((s) => `• ${s}`).join('\n')
    : paper?.abstract || 'No abstract available to summarize.';
}

export async function explainPaperHelper({
  mode = 'summarize',
  selectedText = '',
  paper = {},
  fullText = '',
  settings = {},
} = {}) {
  const contextText = String(fullText || paper?.abstract || '').slice(0, 10000);
  if (hasConfiguredAiKey(settings) && (selectedText || contextText)) {
    const instruction =
      mode === 'selection'
        ? `Explain this selected passage in plain, jargon-free English:\n"${selectedText}"`
        : mode === 'terms'
        ? 'List and explain 4-5 key technical terms from this paper in plain English.'
        : mode === 'prereqs'
        ? 'Explain in 3 short bullets what a reader should know first before reading this paper.'
        : 'Summarize this paper in 3 concise, plain-English bullets.';

    const prompt = `${instruction}\nStrict rule: Stay grounded ONLY in the text below.\n\nTitle: ${
      paper?.title || ''
    }\nText:\n${contextText}`;
    const aiRes = await callHelperLlm(prompt, settings);
    if (aiRes) return { text: aiRes, usedAi: true };
  }

  return {
    text: deterministicPaperHelper({ mode, selectedText, paper, fullText }),
    usedAi: false,
  };
}
