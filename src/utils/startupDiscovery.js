import { fetchRssFeed } from './dataFetcher';
import { STRICT_FACTUAL_CONTRACT } from './aiAnalyzer';
import { verifyAiSummary } from './factVerifier';
import { getStartupCachedTweets } from './startupDeepDive';

export const STARTUP_DISCOVERY_CACHE_KEY = 'ai_tech_intel_startup_discovery_v1';
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const COUNTRY_MAP = [
  { country: 'US', flag: '🇺🇸', re: /\b(united states|usa|us|san francisco|new york|austin|boston|seattle|palo alto|mountain view|los angeles|california)\b/i },
  { country: 'India', flag: '🇮🇳', re: /\b(india|bengaluru|bangalore|mumbai|delhi|gurugram|hyderabad|chennai)\b/i },
  { country: 'China', flag: '🇨🇳', re: /\b(china|beijing|shanghai|hangzhou|shenzhen)\b/i },
  { country: 'UK', flag: '🇬🇧', re: /\b(united kingdom|uk|london|cambridge|oxford)\b/i },
  { country: 'Japan', flag: '🇯🇵', re: /\b(japan|tokyo|osaka)\b/i },
  { country: 'South Korea', flag: '🇰🇷', re: /\b(south korea|korea|seoul|seongnam)\b/i },
];

function inferCountry(text = '') {
  for (const entry of COUNTRY_MAP) {
    if (entry.re.test(text)) {
      return { country: entry.country, flag: entry.flag };
    }
  }
  return { country: 'US', flag: '🌐' };
}

function inferIsAi(text = '') {
  return /\b(ai|llm|agent|gpt|ml|machine learning|neural|model|copilot|generative)\b/i.test(
    text
  );
}

function inferSector(text = '', isAI = false) {
  const t = text.toLowerCase();
  if (/\b(fintech|payment|bank|card|lending|treasury)\b/.test(t)) return 'Fintech';
  if (/\b(robot|hardware|chip|semiconductor|drone|gpu|asic)\b/.test(t)) return 'Robotics & Hardware';
  if (/\b(ev|energy|battery|solar|climate|grid)\b/.test(t)) return 'EV / Energy';
  if (/\b(biotech|bio|health|medical|pharma|genome)\b/.test(t)) return 'Biotech / DeepTech';
  if (/\b(commerce|delivery|consumer|retail|grocery)\b/.test(t)) return 'Quick-Commerce / Consumer';
  if (isAI) return 'AI / Models';
  return 'SaaS / DevTools';
}

function inferYcStage(batch = '') {
  if (/^(W24|S24|F24|W25|S25|X25)/i.test(batch)) {
    return 'Pre-Launch & Seed';
  }
  return 'Established / Growth';
}

function buildCareersUrl(website = '') {
  if (!website) return '';
  return `${website.replace(/\/+$/, '')}/careers`;
}

export function normalizeYcCompany(c) {
  const locationText = c.all_locations || c.location || '';
  const { country, flag } = inferCountry(locationText);
  const blob = `${c.name || ''} ${c.one_liner || ''} ${c.long_description || ''} ${(c.tags || []).join(' ')}`;
  const isAI = inferIsAi(blob);
  const stage = inferYcStage(c.batch || '');
  const website = c.website || c.url || 'https://www.ycombinator.com';

  return {
    id: `yc-${c.id || c.slug || c.name}`,
    name: c.name || 'YC Startup',
    country,
    city: locationText || country,
    flag,
    isAI,
    sector: inferSector(blob, isAI),
    stage,
    batch: c.batch || '',
    teamSize: c.team_size || null,
    isHiring: Boolean(c.isHiring),
    founded: 2023,
    website,
    careersUrl: buildCareersUrl(website),
    summary: c.one_liner || c.long_description || 'Y Combinator backed startup.',
    funding: {
      totalRaised: stage === 'Pre-Launch & Seed' ? 'YC Seed ($500K+)' : 'YC Growth',
      latestRound: c.batch ? `YC ${c.batch}` : 'Y Combinator',
      valuation: 'Private',
      rounds: [
        {
          stage: c.batch ? `YC ${c.batch}` : 'Seed',
          amount: '$500K+',
          date: c.batch || 'Recent',
          leadInvestor: 'Y Combinator',
        },
      ],
    },
    investors: ['Y Combinator'],
    marketing: {
      businessModel: 'B2B / SaaS / Product-Led',
      targetAudience: 'Early adopters & enterprise teams',
      gtmStrategy: 'Y Combinator launch & rapid iteration',
      acquisitionChannels: ['Hacker News', 'Product-Led', 'Direct Outbound'],
      pricingModel: 'Usage / Subscription',
    },
    financials: {
      status: 'Private / Undisclosed',
      latestRevenue: 'Private — Undisclosed',
      netProfitLoss: 'Private — Undisclosed',
      fiscalPeriod: 'Current',
      sourceNote: 'Y Combinator OSS Directory',
    },
    matchKeywords: [c.name].filter(Boolean),
    sourceTag: `YC ${c.batch || 'Top'}`,
  };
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

export function loadDiscoveryCache() {
  try {
    const raw = localStorage.getItem(STARTUP_DISCOVERY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - (parsed.cachedAt || 0) > TWELVE_HOURS_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveDiscoveryCache(payload) {
  try {
    localStorage.setItem(
      STARTUP_DISCOVERY_CACHE_KEY,
      JSON.stringify({ ...payload, cachedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchStartupDiscovery({ force = false } = {}) {
  if (!force) {
    const cached = loadDiscoveryCache();
    if (cached) return cached;
  }

  const phFeed = {
    id: 'ph-main',
    name: 'Product Hunt',
    url: 'https://www.producthunt.com/feed',
    category: 'Tech News',
  };
  const phAiFeed = {
    id: 'ph-ai',
    name: 'Product Hunt AI',
    url: 'https://www.producthunt.com/feed?category=artificial-intelligence',
    category: 'Tech News',
  };
  const seedNewsFeed = {
    id: 'gnews-seed',
    name: 'Seed & Stealth News',
    url: 'https://news.google.com/rss/search?q=%22seed+round%22+OR+%22pre-seed%22+OR+%22stealth%22+startup+AI&hl=en-US&gl=US&ceid=US:en',
    category: 'Tech News',
  };
  const hnLaunchUrl =
    'https://hn.algolia.com/api/v1/search_by_date?query=%22Launch+HN%22+OR+%22Show+HN%22&tags=story&hitsPerPage=20';
  const ycTopUrl = 'https://yc-oss.github.io/api/companies/top.json';

  const [ycRes, phRes, phAiRes, hnRes, seedRes] = await Promise.allSettled([
    fetchWithTimeout(ycTopUrl).then((r) => (r.ok ? r.json() : [])),
    fetchRssFeed(phFeed),
    fetchRssFeed(phAiFeed),
    fetchWithTimeout(hnLaunchUrl).then((r) => (r.ok ? r.json() : { hits: [] })),
    fetchRssFeed(seedNewsFeed),
  ]);

  const discovered = [];

  // 1) YC Top Companies (cap at 60 to keep localStorage fast)
  if (ycRes.status === 'fulfilled' && Array.isArray(ycRes.value)) {
    for (const c of ycRes.value.slice(0, 60)) {
      discovered.push(normalizeYcCompany(c));
    }
  }

  // 2) Product Hunt Launches
  const phItems = [
    ...(phRes.status === 'fulfilled' ? phRes.value : []),
    ...(phAiRes.status === 'fulfilled' ? phAiRes.value : []),
  ];
  const seenPh = new Set();
  for (const item of phItems.slice(0, 20)) {
    if (!item.url || seenPh.has(item.url)) continue;
    seenPh.add(item.url);
    const isAI = inferIsAi(`${item.title} ${item.excerpt}`);
    discovered.push({
      id: `ph-${item.id}`,
      name: item.title.split('—')[0].split(':')[0].trim().slice(0, 60),
      country: 'US',
      city: 'Product Hunt Launch',
      flag: '🚀',
      isAI,
      sector: inferSector(`${item.title} ${item.excerpt}`, isAI),
      stage: 'Newly Launching',
      founded: new Date().getFullYear(),
      website: item.url,
      careersUrl: buildCareersUrl(item.url),
      summary: item.excerpt || item.title,
      funding: {
        totalRaised: 'Newly Launching',
        latestRound: 'Product Hunt Launch',
        valuation: 'Early Stage',
        rounds: [],
      },
      investors: ['Bootstrapped / Angel'],
      marketing: {
        businessModel: 'Product-Led Launch',
        targetAudience: 'Early adopters & builders',
        gtmStrategy: 'Product Hunt daily launch & community feedback',
        acquisitionChannels: ['Product Hunt', 'X / Social'],
        pricingModel: 'Freemium / SaaS',
      },
      financials: {
        status: 'Private / Undisclosed',
        latestRevenue: 'Early Launch',
        netProfitLoss: 'Private — Undisclosed',
        fiscalPeriod: 'Current',
        sourceNote: 'Product Hunt RSS',
      },
      matchKeywords: [item.title.split(' ')[0]].filter(Boolean),
      sourceTag: 'Product Hunt',
    });
  }

  // 3) Launch HN / Show HN
  if (hnRes.status === 'fulfilled' && Array.isArray(hnRes.value?.hits)) {
    for (const hit of hnRes.value.hits.slice(0, 15)) {
      if (!hit.title) continue;
      const cleanName = hit.title
        .replace(/^(Launch HN|Show HN):\s*/i, '')
        .split('–')[0]
        .split('-')[0]
        .trim()
        .slice(0, 55);
      const siteUrl = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
      const isAI = inferIsAi(hit.title);

      discovered.push({
        id: `hn-launch-${hit.objectID}`,
        name: cleanName || hit.title,
        country: 'US',
        city: 'Hacker News Launch',
        flag: '🚀',
        isAI,
        sector: inferSector(hit.title, isAI),
        stage: 'Newly Launching',
        founded: new Date().getFullYear(),
        website: siteUrl,
        careersUrl: buildCareersUrl(siteUrl),
        summary: `${hit.title} (${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments on HN)`,
        funding: {
          totalRaised: 'HN Launch',
          latestRound: 'Show HN / Launch HN',
          valuation: 'Early Stage',
          rounds: [],
        },
        investors: ['Hacker News Community'],
        marketing: {
          businessModel: 'Developer / Product-Led',
          targetAudience: 'Developers & early adopters',
          gtmStrategy: 'Show HN / Launch HN technical launch',
          acquisitionChannels: ['Hacker News', 'GitHub'],
          pricingModel: 'Freemium / Usage',
        },
        financials: {
          status: 'Private / Undisclosed',
          latestRevenue: 'Early Launch',
          netProfitLoss: 'Private — Undisclosed',
          fiscalPeriod: 'Current',
          sourceNote: 'Algolia HN Launch Feed',
        },
        matchKeywords: [cleanName].filter(Boolean),
        sourceTag: 'HN Launch',
      });
    }
  }

  // 4) Seed & Pre-Seed News
  if (seedRes.status === 'fulfilled' && Array.isArray(seedRes.value)) {
    for (const item of seedRes.value.slice(0, 12)) {
      const { country, flag } = inferCountry(`${item.title} ${item.excerpt}`);
      const isAI = inferIsAi(`${item.title} ${item.excerpt}`);
      discovered.push({
        id: `seed-news-${item.id}`,
        name: item.title.split('raises')[0].split('secures')[0].trim().slice(0, 55) || item.title.slice(0, 55),
        country,
        city: `${country} (Seed Signal)`,
        flag,
        isAI,
        sector: inferSector(`${item.title} ${item.excerpt}`, isAI),
        stage: 'Pre-Launch & Seed',
        founded: new Date().getFullYear(),
        website: item.url,
        careersUrl: buildCareersUrl(item.url),
        summary: item.title,
        funding: {
          totalRaised: 'Seed / Pre-Seed',
          latestRound: 'Seed Round (News)',
          valuation: 'Early Stage',
          rounds: [],
        },
        investors: ['Seed Investors'],
        marketing: {
          businessModel: 'Early Commercialization',
          targetAudience: 'Early enterprise & prosumer',
          gtmStrategy: 'Seed launch announcement',
          acquisitionChannels: ['Tech Press', 'Direct'],
          pricingModel: 'TBD',
        },
        financials: {
          status: 'Private / Undisclosed',
          latestRevenue: 'Early Stage',
          netProfitLoss: 'Private — Undisclosed',
          fiscalPeriod: 'Current',
          sourceNote: 'Google News Seed RSS',
        },
        matchKeywords: [item.title.split(' ')[0]].filter(Boolean),
        sourceTag: 'Seed News',
      });
    }
  }

  const payload = { items: discovered };
  saveDiscoveryCache(payload);
  return { ...payload, cachedAt: Date.now() };
}

export async function lookupStartupLive(query, settings, xRuntime) {
  const cleanQuery = query.trim();
  const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    cleanQuery
  )}`;
  const gNewsFeed = {
    id: `live-gnews-${cleanQuery}`,
    name: 'Google News',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      `${cleanQuery} startup funding OR revenue OR investors OR launch`
    )}&hl=en-US&gl=US&ceid=US:en`,
    category: 'Tech News',
  };
  const hnUrl = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    cleanQuery
  )}&tags=story&hitsPerPage=8`;

  const [wikiRes, newsRes, hnRes] = await Promise.allSettled([
    fetchWithTimeout(wikiUrl).then((r) => (r.ok ? r.json() : null)),
    fetchRssFeed(gNewsFeed),
    fetchWithTimeout(hnUrl).then((r) => (r.ok ? r.json() : { hits: [] })),
  ]);

  const wiki = wikiRes.status === 'fulfilled' ? wikiRes.value : null;
  const gNews = newsRes.status === 'fulfilled' ? newsRes.value : [];
  const hnHits =
    hnRes.status === 'fulfilled' && Array.isArray(hnRes.value?.hits)
      ? hnRes.value.hits.map((hit) => ({
          id: `live-hn-${hit.objectID}`,
          title: hit.title,
          url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          source: 'Hacker News',
          publishedAt: hit.created_at || '',
          timestamp: Date.parse(hit.created_at) || 0,
          excerpt: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments`,
        }))
      : [];

  const combinedNews = [...gNews, ...hnHits].sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
  );
  const rawSourceText = [
    wiki?.extract || '',
    ...combinedNews.slice(0, 8).map((n) => `${n.title} ${n.excerpt || ''}`),
  ].join('\n');

  const { country, flag } = inferCountry(rawSourceText);
  const isAI = inferIsAi(`${cleanQuery} ${rawSourceText}`);
  const officialUrl =
    wiki?.content_urls?.desktop?.page ||
    combinedNews[0]?.url ||
    `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`;

  let summary =
    wiki?.extract ||
    combinedNews[0]?.title ||
    `Live startup lookup for ${cleanQuery}.`;
  let totalRaised = 'See Live News';
  let latestRound = combinedNews[0]?.title?.slice(0, 48) || 'Live Lookup';
  let gtmStrategy = 'Direct & Product-Led Growth';
  let pnlStatus = 'Private / Undisclosed';
  let factScore = 95;
  let factBreakdown = 'Direct Wikipedia, Google News & HN sources';

  // Optional grounded BYOK AI extraction if user configured an API key
  if (settings?.aiProvider && settings.aiProvider !== 'free' && rawSourceText.trim()) {
    try {
      const prompt = `${STRICT_FACTUAL_CONTRACT}

Extract a structured startup profile for "${cleanQuery}" using ONLY this source text:
${rawSourceText.slice(0, 3500)}

Return ONLY valid JSON:
{
  "summary": "1-2 sentence factual overview",
  "totalRaised": "e.g. $50M or Not stated in source",
  "latestRound": "e.g. Series A or Not stated in source",
  "gtmStrategy": "1 sentence on go-to-market or Not stated in source",
  "pnlStatus": "Profitable | Narrowing Losses | High-Growth / Burning | Private / Undisclosed",
  "citedSpans": ["exact short quote copied verbatim from source"],
  "sourceUrl": "${officialUrl}"
}`;

      let rawAi = '';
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
              generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          rawAi = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        }
      } else if (settings.aiProvider === 'openrouter' && settings.openrouter?.apiKey?.trim()) {
        const model = settings.openrouter?.model?.trim() || 'openrouter/free';
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
        });
        if (res.ok) {
          const data = await res.json();
          rawAi = data?.choices?.[0]?.message?.content || '';
        }
      }

      if (rawAi) {
        const parsed = JSON.parse(
          rawAi
            .trim()
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/```$/i, '')
            .trim()
        );
        const check = verifyAiSummary({
          summaryText: parsed.summary,
          citedSpans: parsed.citedSpans,
          sourceUrl: parsed.sourceUrl || officialUrl,
          rawSourceText,
          strictMode: Boolean(settings?.hallucinationOptimizer?.strictMode),
          fallbackText: summary,
        });
        summary = check.displayText;
        factScore = check.factScore;
        factBreakdown = check.factBreakdown;
        if (!check.isFallback) {
          totalRaised = parsed.totalRaised || totalRaised;
          latestRound = parsed.latestRound || latestRound;
          gtmStrategy = parsed.gtmStrategy || gtmStrategy;
          pnlStatus = parsed.pnlStatus || pnlStatus;
        }
      }
    } catch {
      // Keep deterministic fallback cleanly
    }
  }

  const liveStartup = {
    id: `live-${cleanQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: wiki?.title || cleanQuery,
    country,
    city: `${country} (Live Lookup)`,
    flag,
    isAI,
    sector: inferSector(`${cleanQuery} ${rawSourceText}`, isAI),
    stage: 'Established / Growth',
    founded: new Date().getFullYear(),
    website: officialUrl,
    careersUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(
      cleanQuery
    )}`,
    summary,
    funding: {
      totalRaised,
      latestRound,
      valuation: 'Private / Reported',
      rounds: [],
    },
    investors: ['See Live News'],
    marketing: {
      businessModel: 'Commercial / SaaS / Enterprise',
      targetAudience: 'Target market',
      gtmStrategy,
      acquisitionChannels: ['Direct', 'Community', 'Press'],
      pricingModel: 'See official website',
    },
    financials: {
      status: pnlStatus,
      latestRevenue: 'See Live News',
      netProfitLoss: 'Private — Undisclosed',
      fiscalPeriod: 'Current',
      sourceNote: 'Live Wikipedia + Google News + HN Lookup',
    },
    matchKeywords: [cleanQuery],
    isLiveLookup: true,
    liveNews: combinedNews,
    factScore,
    factBreakdown,
    cachedTweetsPreview: getStartupCachedTweets(
      { name: cleanQuery, matchKeywords: [cleanQuery] },
      settings?.xProviders,
      xRuntime
    ),
  };

  return liveStartup;
}
