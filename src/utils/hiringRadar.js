import { fetchRssFeed } from './dataFetcher';
import { STRICT_FACTUAL_CONTRACT } from './aiAnalyzer';

export const HIRING_RADAR_CACHE_KEY = 'ai_tech_intel_hiring_cache_v1';
export const HIRING_SNAPSHOTS_KEY = 'ai_tech_intel_hiring_snapshots_v1';
export const MONTHLY_REPORT_CACHE_KEY = 'ai_tech_intel_monthly_report_v1';

export const ROLE_BUCKETS = [
  'AI / ML Engineer',
  'Data Engineer',
  'MLOps / Infra',
  'Research Scientist',
  'Fullstack / Frontend',
  'Product / Other',
];

const LAYOFF_KEYWORDS = [
  'layoff',
  'layoffs',
  'job cuts',
  'restructuring',
  'workforce reduction',
  'downsizing',
];

const DEFAULT_LAYOFF_FEEDS = [
  {
    id: 'layoff-tc',
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    category: 'Layoff News',
  },
  {
    id: 'layoff-et-tech',
    name: 'Economic Times Tech',
    url: 'https://economictimes.indiatimes.com/tech/rssfeeds/13357270.cms',
    category: 'Layoff News',
  },
  {
    id: 'layoff-reuters-tech',
    name: 'Reuters Tech (News)',
    url: 'https://news.google.com/rss/search?q=site:reuters.com/technology+OR+layoffs+tech&hl=en-US&gl=US&ceid=US:en',
    category: 'Layoff News',
  },
];

const HN_SKILL_PATTERNS = [
  { skill: 'Python', re: /\bpython\b/i },
  { skill: 'TypeScript', re: /\btypescript\b/i },
  { skill: 'React', re: /\breact(\.js)?\b/i },
  { skill: 'LLM / AI', re: /\b(llm|ai|genai|machine learning|ml)\b/i },
  { skill: 'PyTorch', re: /\bpytorch\b/i },
  { skill: 'Rust', re: /\brust\b/i },
  { skill: 'Go', re: /\b(golang|\bgo\b)/i },
  { skill: 'Kubernetes', re: /\b(kubernetes|k8s)\b/i },
  { skill: 'Postgres', re: /\bpostgres(ql)?\b/i },
  { skill: 'AWS / Cloud', re: /\b(aws|gcp|azure)\b/i },
  { skill: 'Agents / RAG', re: /\b(agent|rag|evals)\b/i },
];

export function categorizeRoleTitle(title = '') {
  const t = title.toLowerCase();

  if (
    /\b(research scientist|applied scientist|research engineer|postdoc)\b/.test(t) ||
    (/\bresearch\b/.test(t) && /\b(ai|ml|alignment|safety|model|vision|nlp)\b/.test(t))
  ) {
    return 'Research Scientist';
  }

  if (
    /\b(ai|ml|machine learning|deep learning|llm|genai|nlp|computer vision|rlhf)\b/.test(
      t
    )
  ) {
    return 'AI / ML Engineer';
  }

  if (
    /\b(data engineer|analytics engineer|etl|spark|lakehouse|data platform|warehouse|bi engineer)\b/.test(
      t
    )
  ) {
    return 'Data Engineer';
  }

  if (
    /\b(mlops|infrastructure|infra|sre|site reliability|devops|kubernetes|distributed systems|systems engineer|platform engineer|inference|gpu|kernel)\b/.test(
      t
    )
  ) {
    return 'MLOps / Infra';
  }

  if (
    /\b(fullstack|full-stack|full stack|frontend|front-end|react|typescript|ui engineer|web engineer|product engineer|software engineer)\b/.test(
      t
    )
  ) {
    return 'Fullstack / Frontend';
  }

  return 'Product / Other';
}

async function fetchWithTimeout(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCompanyBoardJobs(slug) {
  const cleanSlug = slug.trim().toLowerCase();
  // 1) Try Greenhouse public API
  try {
    const ghUrl = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
      cleanSlug
    )}/jobs`;
    const ghRes = await fetchWithTimeout(ghUrl);
    if (ghRes.ok) {
      const data = await ghRes.json();
      if (Array.isArray(data.jobs) && data.jobs.length > 0) {
        return {
          slug: cleanSlug,
          provider: 'Greenhouse',
          jobs: data.jobs.map((j) => ({
            id: `gh-${cleanSlug}-${j.id}`,
            title: j.title || 'Untitled Role',
            bucket: categorizeRoleTitle(j.title),
            location: j.location?.name || 'Remote / Unspecified',
            url: j.absolute_url || `https://boards.greenhouse.io/${cleanSlug}`,
            company: cleanSlug,
          })),
        };
      }
    }
  } catch {
    // Fall through to Lever
  }

  // 2) Try Lever public API
  try {
    const leverUrl = `https://api.lever.co/v0/postings/${encodeURIComponent(
      cleanSlug
    )}?mode=json`;
    const leverRes = await fetchWithTimeout(leverUrl);
    if (leverRes.ok) {
      const data = await leverRes.json();
      if (Array.isArray(data) && data.length > 0) {
        return {
          slug: cleanSlug,
          provider: 'Lever',
          jobs: data.map((j) => ({
            id: `lever-${cleanSlug}-${j.id}`,
            title: j.text || 'Untitled Role',
            bucket: categorizeRoleTitle(j.text),
            location: j.categories?.location || 'Remote / Unspecified',
            url: j.hostedUrl || `https://jobs.lever.co/${cleanSlug}`,
            company: cleanSlug,
          })),
        };
      }
    }
  } catch {
    // Handled below
  }

  return {
    slug: cleanSlug,
    provider: 'Unavailable',
    jobs: [],
  };
}

export async function fetchWhoIsHiringSkills() {
  const searchUrl =
    'https://hn.algolia.com/api/v1/search_by_date?query=%22Who+is+hiring%22&tags=ask_hn&hitsPerPage=3';
  const searchRes = await fetchWithTimeout(searchUrl);
  if (!searchRes.ok) {
    throw new Error(`HN Who is Hiring search failed (${searchRes.status})`);
  }
  const searchData = await searchRes.json();
  const thread =
    searchData.hits?.find((h) => /who is hiring/i.test(h.title || '')) ||
    searchData.hits?.[0];

  if (!thread?.objectID) {
    return { threadTitle: 'Ask HN: Who is hiring?', threadUrl: '', skills: [], totalComments: 0 };
  }

  const itemUrl = `https://hn.algolia.com/api/v1/items/${thread.objectID}`;
  const itemRes = await fetchWithTimeout(itemUrl, 12000);
  if (!itemRes.ok) {
    throw new Error(`HN thread fetch failed (${itemRes.status})`);
  }
  const itemData = await itemRes.json();
  const comments = Array.isArray(itemData.children) ? itemData.children : [];

  const counts = HN_SKILL_PATTERNS.map((p) => ({ skill: p.skill, count: 0 }));
  for (const comment of comments.slice(0, 150)) {
    const text = comment.text || '';
    HN_SKILL_PATTERNS.forEach((p, idx) => {
      if (p.re.test(text)) {
        counts[idx].count += 1;
      }
    });
  }

  return {
    threadTitle: thread.title || 'Ask HN: Who is hiring?',
    threadUrl: `https://news.ycombinator.com/item?id=${thread.objectID}`,
    totalComments: comments.length,
    skills: counts.filter((c) => c.count > 0).sort((a, b) => b.count - a.count),
  };
}

export async function fetchLayoffArticles(rssFeeds = []) {
  const customLayoffFeeds = rssFeeds.filter(
    (f) => f.category === 'Layoff News' || f.category === 'Tech News'
  );
  const allFeeds = [...DEFAULT_LAYOFF_FEEDS, ...customLayoffFeeds];

  // Dedupe feeds by URL
  const uniqueFeeds = [];
  const seenUrls = new Set();
  for (const f of allFeeds) {
    const key = f.url.trim().toLowerCase();
    if (!seenUrls.has(key)) {
      seenUrls.add(key);
      uniqueFeeds.push(f);
    }
  }

  const settled = await Promise.allSettled(uniqueFeeds.map((f) => fetchRssFeed(f)));
  const matched = [];
  const seenArticleUrls = new Set();

  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const text = `${item.title || ''} ${item.excerpt || ''}`.toLowerCase();
      const matchedKeyword = LAYOFF_KEYWORDS.find((kw) => text.includes(kw));
      if (matchedKeyword && item.url && !seenArticleUrls.has(item.url)) {
        seenArticleUrls.add(item.url);
        matched.push({
          ...item,
          matchedKeyword,
        });
      }
    }
  }

  return matched.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

function getIsoWeekLabel(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function buildSampleBaselineSnapshots() {
  const now = new Date();
  const offsets = [28, 21, 14, 7];
  const samples = [
    { aiDataRoles: 118, layoffArticleCount: 9 },
    { aiDataRoles: 126, layoffArticleCount: 11 },
    { aiDataRoles: 134, layoffArticleCount: 7 },
    { aiDataRoles: 142, layoffArticleCount: 8 },
  ];

  return offsets.map((daysAgo, idx) => {
    const dt = new Date(now.getTime() - daysAgo * 86400000);
    return {
      week: getIsoWeekLabel(dt),
      label: `${getIsoWeekLabel(dt)} (Sample)`,
      aiDataRoles: samples[idx].aiDataRoles,
      totalOpenRoles: samples[idx].aiDataRoles + 85,
      layoffArticleCount: samples[idx].layoffArticleCount,
      openRolesByBucket: {
        'AI / ML Engineer': Math.round(samples[idx].aiDataRoles * 0.48),
        'Data Engineer': Math.round(samples[idx].aiDataRoles * 0.22),
        'MLOps / Infra': Math.round(samples[idx].aiDataRoles * 0.3),
        'Research Scientist': 18,
        'Fullstack / Frontend': 42,
        'Product / Other': 25,
      },
      isSample: true,
    };
  });
}

export function loadWeeklySnapshots() {
  try {
    const raw = localStorage.getItem(HIRING_SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Seed below
  }
  const seeded = buildSampleBaselineSnapshots();
  localStorage.setItem(HIRING_SNAPSHOTS_KEY, JSON.stringify(seeded));
  return seeded;
}

export function recordWeeklySnapshot(openRolesByBucket, layoffArticleCount) {
  const existing = loadWeeklySnapshots();
  const currentWeek = getIsoWeekLabel(new Date());
  const aiDataRoles =
    (openRolesByBucket['AI / ML Engineer'] || 0) +
    (openRolesByBucket['Data Engineer'] || 0) +
    (openRolesByBucket['MLOps / Infra'] || 0) +
    (openRolesByBucket['Research Scientist'] || 0);
  const totalOpenRoles = Object.values(openRolesByBucket).reduce(
    (sum, v) => sum + v,
    0
  );

  const liveEntry = {
    week: currentWeek,
    label: `${currentWeek} (Live)`,
    aiDataRoles,
    totalOpenRoles,
    layoffArticleCount,
    openRolesByBucket,
    isSample: false,
  };

  const idx = existing.findIndex((s) => s.week === currentWeek && !s.isSample);
  const next = [...existing];
  if (idx >= 0) {
    next[idx] = liveEntry;
  } else {
    next.push(liveEntry);
  }

  const trimmed = next.slice(-12);
  try {
    localStorage.setItem(HIRING_SNAPSHOTS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
  return trimmed;
}

function safeString(val) {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object') {
    if (typeof val.summary === 'string') return val.summary;
    if (Array.isArray(val)) return val.map(safeString).join(' ');
    return JSON.stringify(val);
  }
  return val == null ? '' : String(val);
}

export function loadCachedHiringRadar() {
  try {
    const raw = localStorage.getItem(HIRING_RADAR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      companyBoards: Array.isArray(parsed.companyBoards) ? parsed.companyBoards : [],
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
      totalOpenRoles: Number(parsed.totalOpenRoles) || 0,
      hnHiring: parsed.hnHiring && typeof parsed.hnHiring === 'object'
        ? {
            threadTitle: safeString(parsed.hnHiring.threadTitle),
            threadUrl: safeString(parsed.hnHiring.threadUrl),
            skills: Array.isArray(parsed.hnHiring.skills) ? parsed.hnHiring.skills : [],
            totalComments: Number(parsed.hnHiring.totalComments) || 0,
          }
        : { threadTitle: '', threadUrl: '', skills: [], totalComments: 0 },
      layoffArticles: Array.isArray(parsed.layoffArticles) ? parsed.layoffArticles : [],
      snapshots: Array.isArray(parsed.snapshots) && parsed.snapshots.length > 0
        ? parsed.snapshots
        : loadWeeklySnapshots(),
      lastUpdated: parsed.lastUpdated || null,
    };
  } catch {
    return null;
  }
}

export function saveCachedHiringRadar(data) {
  try {
    localStorage.setItem(HIRING_RADAR_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export function loadCachedMonthlyReport() {
  try {
    const raw = localStorage.getItem(MONTHLY_REPORT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ...parsed,
      rolesMostAtRisk: safeString(parsed.rolesMostAtRisk),
      rolesHiringMost: safeString(parsed.rolesHiringMost),
      careerSignal: safeString(parsed.careerSignal),
    };
  } catch {
    return null;
  }
}

export async function fetchHiringRadarData(companySlugs = [], rssFeeds = []) {
  const [boardSettled, hnSettled, layoffSettled] = await Promise.all([
    Promise.allSettled(companySlugs.map((slug) => fetchCompanyBoardJobs(slug))),
    Promise.allSettled([fetchWhoIsHiringSkills()]),
    Promise.allSettled([fetchLayoffArticles(rssFeeds)]),
  ]);

  const companyBoards = [];
  const openRolesByBucket = Object.fromEntries(ROLE_BUCKETS.map((b) => [b, 0]));
  const companyCountByBucket = Object.fromEntries(
    ROLE_BUCKETS.map((b) => [b, new Set()])
  );

  for (const res of boardSettled) {
    if (res.status !== 'fulfilled') continue;
    const board = res.value;
    companyBoards.push({
      slug: board.slug,
      provider: board.provider,
      totalJobs: board.jobs.length,
    });
    for (const job of board.jobs) {
      openRolesByBucket[job.bucket] = (openRolesByBucket[job.bucket] || 0) + 1;
      companyCountByBucket[job.bucket]?.add(board.slug);
    }
  }

  const totalOpenRoles = Object.values(openRolesByBucket).reduce(
    (sum, n) => sum + n,
    0
  );

  const leaderboard = ROLE_BUCKETS.map((bucket) => {
    const count = openRolesByBucket[bucket] || 0;
    return {
      bucket,
      openRoles: count,
      sharePct: totalOpenRoles > 0 ? Math.round((count / totalOpenRoles) * 100) : 0,
      companyCount: companyCountByBucket[bucket]?.size || 0,
    };
  });

  const hnHiring =
    hnSettled[0].status === 'fulfilled'
      ? hnSettled[0].value
      : { threadTitle: 'Ask HN: Who is hiring?', threadUrl: '', skills: [], totalComments: 0 };

  const layoffArticles =
    layoffSettled[0].status === 'fulfilled' ? layoffSettled[0].value : [];

  const snapshots = recordWeeklySnapshot(openRolesByBucket, layoffArticles.length);

  const payload = {
    companyBoards,
    leaderboard,
    totalOpenRoles,
    hnHiring,
    layoffArticles,
    snapshots,
    lastUpdated: new Date().toISOString(),
  };

  saveCachedHiringRadar(payload);
  return payload;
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

export async function generateMonthlyMarketReport(hiringData, settings) {
  const sortedLeaderboard = [...(hiringData?.leaderboard || [])].sort(
    (a, b) => b.openRoles - a.openRoles
  );
  const topBucket = sortedLeaderboard[0];
  const secondBucket = sortedLeaderboard[1];
  const topSkills = (hiringData?.hnHiring?.skills || [])
    .slice(0, 4)
    .map((s) => s.skill)
    .join(', ');
  const layoffCount = hiringData?.layoffArticles?.length || 0;

  if (!settings || settings.aiProvider === 'free') {
    const report = {
      generatedAt: new Date().toISOString(),
      mode: 'free',
      rolesMostAtRisk:
        layoffCount > 0
          ? `${layoffCount} recent Global & India IT layoff/restructuring articles detected. Generalist non-AI support, legacy maintenance, and redundant middle-management roles face the highest restructuring pressure.`
          : 'Legacy IT maintenance and non-automated operational roles remain most exposed to restructuring as enterprises reallocate budgets toward AI automation.',
      rolesHiringMost:
        topBucket && topBucket.openRoles > 0
          ? `${topBucket.bucket} (${topBucket.openRoles} open roles) and ${
              secondBucket?.bucket || 'MLOps / Infra'
            } (${secondBucket?.openRoles || 0} open roles) lead current demand across tracked boards. HN "Who is Hiring?" highlights ${
              topSkills || 'Python, TypeScript, and LLM engineering'
            }.`
          : 'AI / ML Engineer, MLOps / Infra, and Fullstack Product Engineers continue to lead open requisitions across AI-native companies.',
      careerSignal:
        'Companies are simultaneously trimming legacy headcount while aggressively hiring engineers who can ship, evaluate, and scale production AI systems.',
    };
    localStorage.setItem(MONTHLY_REPORT_CACHE_KEY, JSON.stringify(report));
    return report;
  }

  const prompt = `${STRICT_FACTUAL_CONTRACT}

You are a tech labor market analyst. Based on this live hiring & layoff snapshot:
- Total tracked open roles: ${hiringData?.totalOpenRoles || 0}
- Role buckets: ${sortedLeaderboard.map((r) => `${r.bucket}: ${r.openRoles}`).join(', ')}
- Top HN "Who is Hiring?" skills: ${topSkills || 'N/A'}
- Recent layoff/restructuring headlines (${layoffCount}): ${(
    hiringData?.layoffArticles || []
  )
    .slice(0, 8)
    .map((a) => a.title)
    .join(' | ')}

Return ONLY valid JSON (no markdown fences) with these 3 fields:
{
  "rolesMostAtRisk": "2 concise sentences on roles most at risk based on current restructuring signals.",
  "rolesHiringMost": "2 concise sentences on the engineering roles and skills seeing the strongest hiring demand.",
  "careerSignal": "1-2 concise sentences summarizing the overarching career positioning takeaway."
}`;

  let rawText = '';

  if (settings.aiProvider === 'google') {
    const key = settings.google?.apiKey?.trim();
    if (!key) throw new Error('Google AI Studio API key is missing.');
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
    if (!res.ok) throw new Error(`Google AI Studio returned HTTP ${res.status}`);
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (settings.aiProvider === 'groq') {
    const key = settings.groq?.apiKey?.trim();
    if (!key) throw new Error('Groq API key is missing.');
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
    if (!res.ok) throw new Error(`Groq returned HTTP ${res.status}`);
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  } else if (settings.aiProvider === 'openrouter') {
    const key = settings.openrouter?.apiKey?.trim();
    if (!key) throw new Error('OpenRouter API key is missing.');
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
    if (!res.ok) throw new Error(`OpenRouter returned HTTP ${res.status}`);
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
  const report = {
    generatedAt: new Date().toISOString(),
    mode: settings.aiProvider,
    rolesMostAtRisk: parsed.rolesMostAtRisk,
    rolesHiringMost: parsed.rolesHiringMost,
    careerSignal: parsed.careerSignal,
  };
  localStorage.setItem(MONTHLY_REPORT_CACHE_KEY, JSON.stringify(report));
  return report;
}
