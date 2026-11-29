import { fetchRssFeed } from './dataFetcher';
import { buildDemoTweetsByHandle, resolveActiveProvider } from './xProviderManager';
import { STRICT_FACTUAL_CONTRACT } from './aiAnalyzer';
import { verifyAiSummary } from './factVerifier';

export const LAB_DEEP_DIVE_CACHE_KEY = 'ai_tech_intel_lab_deepdive_v1';
export const LAB_BRIEF_CACHE_KEY = 'ai_tech_intel_lab_briefs_v1';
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

function dedupeAndSortByDate(items) {
  const seen = new Map();
  for (const item of items) {
    if (!item || !item.url) continue;
    const key = normalizeUrl(item.url);
    if (!seen.has(key)) seen.set(key, item);
  }
  return Array.from(seen.values()).sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
  );
}

function matchesKeywords(text = '', keywords = []) {
  if (!text || !keywords.length) return false;
  const lower = text.toLowerCase();
  return keywords.some((kw) => kw && lower.includes(kw.toLowerCase()));
}

export function getLabLocalNewsMatches(lab, intelData) {
  const keywords = lab?.matchKeywords?.length ? lab.matchKeywords : [lab?.name].filter(Boolean);
  const pool = [...(intelData?.aiLabs || []), ...(intelData?.builderSocials || [])];
  return pool.filter((item) =>
    matchesKeywords(`${item.title || ''} ${item.excerpt || ''}`, keywords)
  );
}

export function getLabCachedTweets(lab, xProviders, xRuntime) {
  const status = resolveActiveProvider(xRuntime || {}, xProviders);
  const accounts = xProviders?.accounts || xProviders?.handles || [];
  const accountMap = new Map(
    accounts.map((a) => [a.handle.replace(/^@/, '').toLowerCase(), a])
  );

  const rawByHandle =
    status.mode === 'demo'
      ? buildDemoTweetsByHandle(accounts)
      : xRuntime?.tweetsByHandle || {};

  const affiliatedSet = new Set(
    (lab?.affiliatedHandles || []).map((h) => h.replace(/^@/, '').toLowerCase())
  );
  const keywords = lab?.matchKeywords?.length ? lab.matchKeywords : [lab?.name].filter(Boolean);

  const matched = [];
  for (const [handleKey, tweets] of Object.entries(rawByHandle)) {
    const cleanHandle = handleKey.replace(/^@/, '').toLowerCase();
    const isAffiliated = affiliatedSet.has(cleanHandle);
    const acct = accountMap.get(cleanHandle);

    for (const tweet of tweets || []) {
      const textMatches = matchesKeywords(tweet.text, keywords);
      if (isAffiliated || textMatches) {
        matched.push({
          ...tweet,
          name: acct?.name || tweet.handle,
          role: acct?.role || acct?.category || '',
          matchReason: isAffiliated ? 'Affiliated Leader' : 'Lab Mention',
        });
      }
    }
  }

  return matched.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLabArxivPapers(arxivQuery) {
  if (!arxivQuery) return [];
  const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(
    arxivQuery
  )}&sortBy=submittedDate&sortOrder=descending&max_results=10`;

  let xmlText = '';
  try {
    const direct = await fetchWithTimeout(url);
    if (direct.ok) xmlText = await direct.text();
  } catch {
    // Fallback below
  }

  if (!xmlText) {
    const proxyRes = await fetchWithTimeout(
      `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`
    );
    if (!proxyRes.ok) throw new Error(`arXiv HTTP ${proxyRes.status}`);
    xmlText = await proxyRes.text();
  }

  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  return Array.from(doc.querySelectorAll('entry')).map((entry, idx) => {
    const idUrl = entry.querySelector('id')?.textContent?.trim() || '';
    const title = (entry.querySelector('title')?.textContent || 'Untitled')
      .replace(/\s+/g, ' ')
      .trim();
    const summary = (entry.querySelector('summary')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const published = entry.querySelector('published')?.textContent?.trim() || '';
    const authors = Array.from(entry.querySelectorAll('author > name'))
      .map((el) => el.textContent?.trim())
      .filter(Boolean);
    const pdfUrl =
      entry.querySelector('link[title="pdf"]')?.getAttribute('href') ||
      (idUrl ? idUrl.replace('/abs/', '/pdf/') : '');

    return {
      id: `lab-arxiv-${idx}-${idUrl}`,
      title,
      url: idUrl,
      pdfUrl,
      authors,
      abstract: summary,
      publishedAt: published,
      timestamp: Date.parse(published) || 0,
      source: 'arXiv',
    };
  });
}

async function fetchLabHfModels(hfOrg) {
  if (!hfOrg) return [];
  const url = `https://huggingface.co/api/models?author=${encodeURIComponent(
    hfOrg
  )}&sort=downloads&direction=-1&limit=12`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HF Models HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data.map((m) => ({
    id: m.id || m.modelId,
    downloads: m.downloads || 0,
    likes: m.likes || 0,
    pipelineTag: m.pipeline_tag || 'model',
    lastModified: m.lastModified || m.createdAt || '',
    url: `https://huggingface.co/${m.id || m.modelId}`,
  }));
}

async function fetchLabExternalNews(labName) {
  const hnUrl = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    labName
  )}&tags=story&hitsPerPage=10`;
  const gNewsFeed = {
    id: `gnews-${labName}`,
    name: 'Google News',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      `${labName} AI`
    )}&hl=en-US&gl=US&ceid=US:en`,
    category: 'Tech News',
  };

  const [hnSettled, gNewsSettled] = await Promise.allSettled([
    fetchWithTimeout(hnUrl).then((r) => (r.ok ? r.json() : { hits: [] })),
    fetchRssFeed(gNewsFeed),
  ]);

  const results = [];
  if (hnSettled.status === 'fulfilled' && Array.isArray(hnSettled.value?.hits)) {
    for (const hit of hnSettled.value.hits) {
      if (!hit.title) continue;
      results.push({
        id: `lab-hn-${hit.objectID}`,
        title: hit.title,
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: 'Hacker News',
        publishedAt: hit.created_at || '',
        timestamp: Date.parse(hit.created_at) || 0,
        excerpt: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments`,
      });
    }
  }

  if (gNewsSettled.status === 'fulfilled' && Array.isArray(gNewsSettled.value)) {
    results.push(...gNewsSettled.value);
  }

  return results;
}

export function loadLabDeepDiveCache(labId) {
  try {
    const raw = localStorage.getItem(LAB_DEEP_DIVE_CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const entry = all?.[labId];
    if (!entry) return null;
    if (Date.now() - (entry.cachedAt || 0) > SIX_HOURS_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function saveLabDeepDiveCache(labId, data) {
  try {
    const raw = localStorage.getItem(LAB_DEEP_DIVE_CACHE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[labId] = { ...data, cachedAt: Date.now() };
    localStorage.setItem(LAB_DEEP_DIVE_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
}

export async function fetchLabDeepDive(lab, { force = false } = {}) {
  if (!force) {
    const cached = loadLabDeepDiveCache(lab.id);
    if (cached) return cached;
  }

  const officialFeed = lab.rssUrl
    ? { id: `official-${lab.id}`, name: lab.name, url: lab.rssUrl, category: 'Frontier Labs' }
    : null;

  const [officialRes, newsRes, papersRes, modelsRes] = await Promise.allSettled([
    officialFeed ? fetchRssFeed(officialFeed) : Promise.resolve([]),
    fetchLabExternalNews(lab.name),
    fetchLabArxivPapers(lab.arxivQuery),
    fetchLabHfModels(lab.hfOrg),
  ]);

  const payload = {
    officialPosts: officialRes.status === 'fulfilled' ? officialRes.value : [],
    externalNews:
      newsRes.status === 'fulfilled' ? dedupeAndSortByDate(newsRes.value) : [],
    papers: papersRes.status === 'fulfilled' ? papersRes.value : [],
    models: modelsRes.status === 'fulfilled' ? modelsRes.value : [],
  };

  saveLabDeepDiveCache(lab.id, payload);
  return { ...payload, cachedAt: Date.now() };
}

export function mergeLabNews(localMatches, externalNews) {
  return dedupeAndSortByDate([...(localMatches || []), ...(externalNews || [])]);
}

export function loadCachedLabBrief(labId) {
  try {
    const raw = localStorage.getItem(LAB_BRIEF_CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const entry = all?.[labId];
    if (!entry) return null;
    if (Date.now() - (entry.cachedAt || 0) > TWENTY_FOUR_HOURS_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function saveCachedLabBrief(labId, brief) {
  try {
    const raw = localStorage.getItem(LAB_BRIEF_CACHE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[labId] = { ...brief, cachedAt: Date.now() };
    localStorage.setItem(LAB_BRIEF_CACHE_KEY, JSON.stringify(all));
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

export async function generateLabAiBrief(
  lab,
  { officialPosts, mergedNews, matchedTweets, papers, models },
  settings
) {
  if (!settings || settings.aiProvider === 'free') {
    const topOfficial = officialPosts[0]?.title || `${lab.name} core updates`;
    const topNews = mergedNews[0]?.title || 'active coverage across AI tech media';
    const topPaper = papers[0]?.title || 'recent architecture & scaling research';

    const brief = {
      mode: 'free',
      shippedRecently: `${lab.name} focus: ${lab.focus}. Latest official signal: "${topOfficial}".`,
      communitySaying: `Tracked ${mergedNews.length} news/HN discussions and ${matchedTweets.length} cached leader X mentions. Highlighted coverage: "${topNews}".`,
      engineerTakeaway: `Review "${topPaper}" and explore ${
        models[0]?.id || lab.hfOrg || lab.name
      } on Hugging Face to benchmark against your current stack.`,
    };
    saveCachedLabBrief(lab.id, brief);
    return { ...brief, cachedAt: Date.now() };
  }

  const rawSourceText = [
    lab.name,
    lab.country,
    lab.focus,
    ...officialPosts.slice(0, 5).map((p) => `${p.title} ${p.excerpt || ''}`),
    ...mergedNews.slice(0, 6).map((n) => `${n.title} ${n.excerpt || ''}`),
    ...matchedTweets.slice(0, 5).map((t) => `${t.handle} ${t.text}`),
    ...papers.slice(0, 4).map((p) => p.title),
    ...models.slice(0, 4).map((m) => m.id),
  ].join('\n');

  const prompt = `${STRICT_FACTUAL_CONTRACT}

Summarize the latest intelligence on ${lab.name} (${lab.country}) for an AI engineer.
Official Posts: ${officialPosts.slice(0, 5).map((p) => p.title).join(' | ') || 'None'}
News & HN: ${mergedNews.slice(0, 6).map((n) => n.title).join(' | ') || 'None'}
Leader X Tweets: ${matchedTweets.slice(0, 5).map((t) => `${t.handle}: ${t.text.slice(0, 120)}`).join(' | ') || 'None'}
arXiv Papers: ${papers.slice(0, 4).map((p) => p.title).join(' | ') || 'None'}
HF Models: ${models.slice(0, 4).map((m) => m.id).join(', ') || 'None'}

Return ONLY valid JSON (no markdown fences):
{
  "shippedRecently": "1-2 concise sentences on what the lab shipped or announced recently.",
  "communitySaying": "1-2 concise sentences on what researchers and media are saying about them.",
  "engineerTakeaway": "1-2 concise sentences on the key takeaway for AI engineers.",
  "citedSpans": ["exact short quote copied verbatim from source"],
  "sourceUrl": "${lab.website || 'https://huggingface.co'}"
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
  const sourceUrl = parsed.sourceUrl || lab.website;

  const shippedCheck = verifyAiSummary({
    summaryText: parsed.shippedRecently,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: officialPosts[0]?.title || `${lab.name}: ${lab.focus}`,
  });
  const communityCheck = verifyAiSummary({
    summaryText: parsed.communitySaying,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: mergedNews[0]?.title || `${mergedNews.length} news & ${matchedTweets.length} X mentions tracked.`,
  });
  const takeawayCheck = verifyAiSummary({
    summaryText: parsed.engineerTakeaway,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: papers[0]?.title || models[0]?.id || lab.focus,
  });

  const brief = {
    mode: settings.aiProvider,
    shippedRecently: shippedCheck.displayText,
    communitySaying: communityCheck.displayText,
    engineerTakeaway: takeawayCheck.displayText,
    factScore: Math.round(
      (shippedCheck.factScore + communityCheck.factScore + takeawayCheck.factScore) / 3
    ),
    factBreakdown: shippedCheck.factBreakdown,
  };
  saveCachedLabBrief(lab.id, brief);
  return { ...brief, cachedAt: Date.now() };
}
