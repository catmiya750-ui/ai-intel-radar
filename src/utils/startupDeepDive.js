import { fetchRssFeed } from './dataFetcher';
import { buildDemoTweetsByHandle, resolveActiveProvider } from './xProviderManager';
import { STRICT_FACTUAL_CONTRACT } from './aiAnalyzer';
import { verifyAiSummary } from './factVerifier';

export const STARTUP_NEWS_CACHE_KEY = 'ai_tech_intel_startup_news_v1';
export const STARTUP_BRIEF_CACHE_KEY = 'ai_tech_intel_startup_briefs_v1';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function normalizeUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.origin}${pathname}${parsed.search}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function matchesKeywords(text = '', keywords = []) {
  if (!text || !keywords.length) return false;
  const lower = text.toLowerCase();
  return keywords.some((kw) => kw && lower.includes(kw.toLowerCase()));
}

async function fetchWithTimeout(url, timeoutMs = 9500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function loadStartupNewsCache(startupId) {
  try {
    const raw = localStorage.getItem(STARTUP_NEWS_CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const entry = all?.[startupId];
    if (!entry) return null;
    if (Date.now() - (entry.cachedAt || 0) > SIX_HOURS_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function saveStartupNewsCache(startupId, news) {
  try {
    const raw = localStorage.getItem(STARTUP_NEWS_CACHE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[startupId] = { news, cachedAt: Date.now() };
    localStorage.setItem(STARTUP_NEWS_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota errors
  }
}

export async function fetchStartupFinancialNews(startup, { force = false } = {}) {
  if (!force) {
    const cached = loadStartupNewsCache(startup.id);
    if (cached) return cached;
  }

  const keywords = startup.matchKeywords?.length
    ? startup.matchKeywords
    : [startup.name];

  const gNewsFeed = {
    id: `gnews-startup-${startup.id}`,
    name: 'Google News',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      `${startup.name} funding OR revenue OR profit OR loss`
    )}&hl=en-US&gl=US&ceid=US:en`,
    category: 'Tech News',
  };
  const tcVentureFeed = {
    id: 'tc-venture',
    name: 'TechCrunch Funding',
    url: 'https://techcrunch.com/category/venture/feed/',
    category: 'Tech News',
  };
  const entrackrFeed = {
    id: 'entrackr-feed',
    name: 'Entrackr / Fintrackr',
    url: 'https://entrackr.com/feed/',
    category: 'Tech News',
  };
  const hnUrl = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    startup.name
  )}&tags=story&hitsPerPage=8`;

  const [gNewsRes, tcRes, entRes, hnRes] = await Promise.allSettled([
    fetchRssFeed(gNewsFeed),
    fetchRssFeed(tcVentureFeed),
    fetchRssFeed(entrackrFeed),
    fetchWithTimeout(hnUrl).then((r) => (r.ok ? r.json() : { hits: [] })),
  ]);

  const collected = [];
  if (gNewsRes.status === 'fulfilled') collected.push(...gNewsRes.value);

  if (tcRes.status === 'fulfilled') {
    collected.push(
      ...tcRes.value.filter((item) =>
        matchesKeywords(`${item.title} ${item.excerpt}`, keywords)
      )
    );
  }
  if (entRes.status === 'fulfilled') {
    collected.push(
      ...entRes.value.filter((item) =>
        matchesKeywords(`${item.title} ${item.excerpt}`, keywords)
      )
    );
  }
  if (hnRes.status === 'fulfilled' && Array.isArray(hnRes.value?.hits)) {
    for (const hit of hnRes.value.hits) {
      if (!hit.title) continue;
      collected.push({
        id: `startup-hn-${hit.objectID}`,
        title: hit.title,
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: 'Hacker News',
        publishedAt: hit.created_at || '',
        timestamp: Date.parse(hit.created_at) || 0,
        excerpt: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments`,
      });
    }
  }

  const seen = new Map();
  for (const item of collected) {
    if (!item?.url) continue;
    const key = normalizeUrl(item.url);
    if (!seen.has(key)) seen.set(key, item);
  }
  const deduped = Array.from(seen.values()).sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
  );

  saveStartupNewsCache(startup.id, deduped);
  return { news: deduped, cachedAt: Date.now() };
}

export function getStartupCachedTweets(startup, xProviders, xRuntime) {
  const status = resolveActiveProvider(xRuntime || {}, xProviders);
  const accounts = xProviders?.accounts || xProviders?.handles || [];
  const accountMap = new Map(
    accounts.map((a) => [a.handle.replace(/^@/, '').toLowerCase(), a])
  );

  const rawByHandle =
    status.mode === 'demo'
      ? buildDemoTweetsByHandle(accounts)
      : xRuntime?.tweetsByHandle || {};

  const keywords = startup.matchKeywords?.length
    ? startup.matchKeywords
    : [startup.name];

  const matched = [];
  for (const [handleKey, tweets] of Object.entries(rawByHandle)) {
    const cleanHandle = handleKey.replace(/^@/, '').toLowerCase();
    const acct = accountMap.get(cleanHandle);
    for (const tweet of tweets || []) {
      if (matchesKeywords(tweet.text, keywords)) {
        matched.push({
          ...tweet,
          name: acct?.name || tweet.handle,
          role: acct?.role || acct?.category || '',
        });
      }
    }
  }

  return matched.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export function loadCachedStartupBrief(startupId) {
  try {
    const raw = localStorage.getItem(STARTUP_BRIEF_CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const entry = all?.[startupId];
    if (!entry) return null;
    if (Date.now() - (entry.cachedAt || 0) > TWENTY_FOUR_HOURS_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function saveCachedStartupBrief(startupId, brief) {
  try {
    const raw = localStorage.getItem(STARTUP_BRIEF_CACHE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[startupId] = { ...brief, cachedAt: Date.now() };
    localStorage.setItem(STARTUP_BRIEF_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore
  }
}

async function fetchWith429Backoff(url, options, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, options);
    if (res.status !== 429 || attempt >= maxRetries) return res;
    const delayMs = 1500 * Math.pow(2, attempt);
    attempt += 1;
    await new Promise((r) => setTimeout(r, delayMs));
  }
}

export async function generateStartupBusinessAnalysis(startup, newsItems, settings) {
  if (!settings || settings.aiProvider === 'free') {
    const topHeadline = newsItems[0]?.title || `${startup.name} ${startup.funding.latestRound}`;
    const brief = {
      mode: 'free',
      moatAdvantage: `${startup.name} combines ${startup.marketing.gtmStrategy.toLowerCase()} with ${startup.funding.totalRaised} in backing (${startup.investors.slice(0, 3).join(', ')}).`,
      financialRisk: `Current P&L status is "${startup.financials.status}" (${startup.financials.netProfitLoss}). Key watchpoint: unit economics and capital intensity in ${startup.sector}.`,
      growthOutlook: `Anchored in ${startup.city} with ${startup.financials.latestRevenue} reported revenue. Latest market signal: "${topHeadline}".`,
    };
    saveCachedStartupBrief(startup.id, brief);
    return { ...brief, cachedAt: Date.now() };
  }

  const rawSourceText = [
    startup.name,
    startup.city,
    startup.sector,
    startup.funding.totalRaised,
    startup.funding.latestRound,
    startup.funding.valuation,
    startup.investors.join(' '),
    startup.marketing.businessModel,
    startup.marketing.gtmStrategy,
    startup.financials.status,
    startup.financials.latestRevenue,
    startup.financials.netProfitLoss,
    startup.financials.sourceNote,
    ...newsItems.slice(0, 6).map((n) => `${n.title} ${n.excerpt || ''}`),
  ].join('\n');

  const prompt = `${STRICT_FACTUAL_CONTRACT}

Analyze this startup's business, funding, and P&L health:
Name: ${startup.name} (${startup.city}, ${startup.isAI ? 'AI' : 'Non-AI'}, ${startup.sector})
Funding: ${startup.funding.totalRaised} total, latest ${startup.funding.latestRound}, valuation ${startup.funding.valuation}
Investors: ${startup.investors.join(', ')}
Business Model & GTM: ${startup.marketing.businessModel} | ${startup.marketing.gtmStrategy}
Financials: Status=${startup.financials.status}, Revenue=${startup.financials.latestRevenue}, Net P&L=${startup.financials.netProfitLoss} (${startup.financials.sourceNote})
Recent News Headlines: ${newsItems.slice(0, 6).map((n) => n.title).join(' | ') || 'None'}

Return ONLY valid JSON (no markdown fences):
{
  "moatAdvantage": "1-2 concise sentences on their core competitive moat & distribution advantage.",
  "financialRisk": "1-2 concise sentences on their biggest financial or margin risk.",
  "growthOutlook": "1-2 concise sentences on their 12-month growth outlook.",
  "citedSpans": ["exact short quote copied verbatim from source"],
  "sourceUrl": "${startup.website || 'https://news.ycombinator.com'}"
}`;

  let rawText = '';
  if (settings.aiProvider === 'google') {
    const key = settings.google?.apiKey?.trim();
    if (!key) throw new Error('Google AI Studio API key is missing in Settings.');
    const model = settings.google?.model || 'gemini-3.8-flash';
    const res = await fetchWith429Backoff(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      }
    );
    if (!res.ok) throw new Error(`Google AI Studio HTTP ${res.status}`);
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (settings.aiProvider === 'groq') {
    const key = settings.groq?.apiKey?.trim();
    if (!key) throw new Error('Groq API key is missing in Settings.');
    const res = await fetchWith429Backoff(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: settings.groq?.model?.trim() || 'llama-3.3-70b-versatile',
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
        }),
      }
    );
    if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  } else if (settings.aiProvider === 'openrouter') {
    const key = settings.openrouter?.apiKey?.trim();
    if (!key) throw new Error('OpenRouter API key is missing in Settings.');
    const res = await fetchWith429Backoff(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'AI & Tech Intel Radar',
        },
        body: JSON.stringify({
          model:
            settings.openrouter?.model?.trim() || 'openrouter/free',
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
        }),
      }
    );
    if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  const strictMode = Boolean(settings?.hallucinationOptimizer?.strictMode);
  const citedSpans = Array.isArray(parsed.citedSpans) ? parsed.citedSpans : [];
  const sourceUrl = parsed.sourceUrl || startup.website;

  const moatCheck = verifyAiSummary({
    summaryText: parsed.moatAdvantage,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: `${startup.name}: ${startup.marketing.gtmStrategy}`,
  });
  const riskCheck = verifyAiSummary({
    summaryText: parsed.financialRisk,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: `P&L Status: ${startup.financials.status} (${startup.financials.netProfitLoss})`,
  });
  const outlookCheck = verifyAiSummary({
    summaryText: parsed.growthOutlook,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: `Latest revenue: ${startup.financials.latestRevenue} · ${startup.funding.latestRound}`,
  });

  const brief = {
    mode: settings.aiProvider,
    moatAdvantage: moatCheck.displayText,
    financialRisk: riskCheck.displayText,
    growthOutlook: outlookCheck.displayText,
    factScore: Math.round(
      (moatCheck.factScore + riskCheck.factScore + outlookCheck.factScore) / 3
    ),
    factBreakdown: moatCheck.factBreakdown,
  };
  saveCachedStartupBrief(startup.id, brief);
  return { ...brief, cachedAt: Date.now() };
}
