import { getItemWatchlistHits } from '../utils/watchlist';
import { loadEasySummaryCache } from '../utils/easySummarizer';
import { hasConfiguredAiKey } from './articleMarkdownFormatter';

export const DAILY_BRIEF_CACHE_KEY = 'nous_daily_brief_cache_v1';

export function loadCachedBrief(period = 'today') {
  try {
    const raw = localStorage.getItem(DAILY_BRIEF_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const entry = map?.[period];
    const todayKey = new Date().toISOString().slice(0, 10);
    if (entry?.dateKey === todayKey && entry?.markdown) {
      return entry;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedBrief(period = 'today', payload) {
  try {
    const raw = localStorage.getItem(DAILY_BRIEF_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[period] = {
      ...payload,
      dateKey: new Date().toISOString().slice(0, 10),
    };
    localStorage.setItem(DAILY_BRIEF_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function compileBriefingInputs({
  articles = [],
  papers = [],
  jobs = [],
  watchlist = [],
  period = 'today',
  nowMs = Date.now(),
} = {}) {
  const windowMs = period === 'week' ? 7 * 24 * 3600 * 1000 : 24 * 3600 * 1000;
  const recentArticles = articles.filter((a) => {
    const ms = Date.parse(a.publishedAt || a.collectedAt || '');
    return Number.isNaN(ms) || nowMs - ms <= windowMs;
  });

  const topNews = [...(recentArticles.length > 0 ? recentArticles : articles)]
    .sort((a, b) => (b.scores?.trending || 0) - (a.scores?.trending || 0))
    .slice(0, 5);

  const watchlistMatches =
    watchlist.length > 0
      ? [...articles, ...papers, ...jobs]
          .filter((item) => getItemWatchlistHits(item, watchlist).length > 0)
          .slice(0, 6)
      : [];

  const notablePapers = [...papers].slice(0, 4);

  const freshJobs = jobs.filter((j) => {
    const ms = Date.parse(j.updatedAt || '');
    return !Number.isNaN(ms) && nowMs - ms <= 24 * 3600 * 1000;
  });

  return {
    topNews,
    watchlistMatches,
    notablePapers,
    freshJobsCount: freshJobs.length,
    freshJobsTop: freshJobs.slice(0, 5),
  };
}

export function buildDeterministicBriefMarkdown(inputs, period = 'today') {
  const todayStr = new Date().toISOString().slice(0, 10);
  const title =
    period === 'week'
      ? `# Nous Weekly Intelligence Brief (${todayStr})`
      : `# Nous Daily Intelligence Brief (${todayStr})`;

  const lines = [title, ''];

  lines.push('## Top 5 Stories', '');
  if (inputs.topNews.length === 0) {
    lines.push('_No synced stories yet. Click Refresh Data to populate._', '');
  } else {
    inputs.topNews.forEach((art, idx) => {
      const summary = loadEasySummaryCache(art);
      const tldr = summary?.tldr || art.description || '';
      lines.push(
        `${idx + 1}. **[${art.title}](${art.url || '#'})** — *${
          art.publisher || art.discoverySource || 'Source'
        }*`
      );
      if (tldr) lines.push(`   - ${tldr.slice(0, 180)}`);
    });
    lines.push('');
  }

  if (inputs.watchlistMatches.length > 0) {
    lines.push('## Watchlist Highlights', '');
    inputs.watchlistMatches.forEach((item) => {
      const link = item.url || item.applyUrl || '#';
      const label = item.companyName ? `${item.companyName}: ${item.title}` : item.title;
      lines.push(`- **[${label}](${link})**`);
    });
    lines.push('');
  }

  lines.push('## Notable Research & Papers', '');
  if (inputs.notablePapers.length === 0) {
    lines.push('_No recent preprints cached._', '');
  } else {
    inputs.notablePapers.forEach((p) => {
      lines.push(`- **[${p.title}](${p.url || '#'})** (${p.source || 'arXiv'})`);
    });
    lines.push('');
  }

  lines.push('## Live Jobs Pulse (<24h)', '');
  lines.push(`**${inputs.freshJobsCount}** new roles posted in the last 24 hours.`);
  if (inputs.freshJobsTop.length > 0) {
    lines.push('');
    inputs.freshJobsTop.forEach((j) => {
      lines.push(
        `- **[${j.companyName || j.company || 'Company'} — ${j.title}](${j.applyUrl || j.url || '#'})** (${
          j.city || j.location || 'Remote'
        })`
      );
    });
  }

  return lines.join('\n');
}

async function callBriefingLlm(prompt, settings) {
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
    // Fall back to deterministic briefing
  }
  return '';
}

export async function generateIntelligenceBrief({
  articles = [],
  papers = [],
  jobs = [],
  watchlist = [],
  period = 'today',
  settings = {},
} = {}) {
  const inputs = compileBriefingInputs({ articles, papers, jobs, watchlist, period });
  const fallbackMd = buildDeterministicBriefMarkdown(inputs, period);

  let markdown = fallbackMd;
  let usedAi = false;

  if (hasConfiguredAiKey(settings)) {
    const prompt = `You are Nous, an AI & Tech intelligence editor.
Write a crisp executive ${
      period === 'week' ? '7-day weekly' : 'daily'
    } Markdown briefing strictly grounded ONLY in the items below.
Keep inline clickable Markdown links [Title](url) for every item you mention. Do NOT invent any facts, numbers, or URLs.

Source material:
${fallbackMd}`;
    const aiText = await callBriefingLlm(prompt, settings);
    if (aiText && aiText.length > 80) {
      markdown = aiText;
      usedAi = true;
    }
  }

  const result = {
    period,
    markdown,
    usedAi,
    factScore: 100,
    generatedAt: new Date().toISOString(),
  };
  saveCachedBrief(period, result);
  return result;
}
