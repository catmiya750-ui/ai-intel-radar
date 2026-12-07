import { hasConfiguredAiKey } from './articleMarkdownFormatter';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has',
  'have', 'how', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the',
  'this', 'to', 'was', 'were', 'what', 'when', 'where', 'which', 'who', 'why',
  'will', 'with', 'about', 'can', 'does', 'do', 'into', 'than', 'then',
]);

export function extractTopRelevantSentences(question = '', rawText = '', limit = 3) {
  const cleanText = String(rawText || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText) return [];

  const qTokens = String(question || '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const sentences = cleanText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  if (sentences.length === 0) return [];
  if (qTokens.length === 0) return sentences.slice(0, limit);

  const scored = sentences.map((sentence, idx) => {
    const lower = sentence.toLowerCase();
    let hits = 0;
    for (const tok of qTokens) {
      if (lower.includes(tok)) hits += 1;
    }
    const bonus =
      (qTokens.some((t) => ['numbers', 'metrics', 'stack', 'benchmark'].includes(t)) &&
        /\d/.test(sentence)
        ? 0.5
        : 0) +
      (idx < 3 ? 0.15 : 0);
    return { sentence, score: hits + bonus };
  });

  return scored
    .filter((s) => s.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.sentence);
}

async function callReaderQaLlm(prompt, settings) {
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
            generationConfig: { temperature: 0.1 },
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
    // Fall back to local sentence matcher
  }
  return '';
}

export async function answerQuestionFromText({
  question,
  title = '',
  text = '',
  settings = {},
}) {
  const q = String(question || '').trim();
  if (!q) return { answer: '', usedAi: false };

  if (hasConfiguredAiKey(settings) && text.trim()) {
    const prompt = `Answer the user's question strictly using ONLY the article/job text below.
If the answer is not in the text, state: "Not mentioned in this article."

Title: ${title}
Text:
${text.slice(0, 12000)}

Question: ${q}`;

    const aiAnswer = await callReaderQaLlm(prompt, settings);
    if (aiAnswer) {
      return { answer: aiAnswer, usedAi: true };
    }
  }

  const matched = extractTopRelevantSentences(q, text, 3);
  if (matched.length === 0) {
    return { answer: 'Not mentioned in this article.', usedAi: false };
  }
  return {
    answer: matched.map((s) => `• ${s}`).join('\n'),
    usedAi: false,
  };
}
