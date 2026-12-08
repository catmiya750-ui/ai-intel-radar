import { buildUnifiedArticle, proxyFetch } from './proxyClient';

let lastGdeltCallMs = 0;
const MIN_GDELT_INTERVAL_MS = 5000;

const GDELT_CACHE_KEY = 'nous_gdelt_cache_v1';

const GDELT_PRIMARY_URL =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=(ai+OR+semiconductor+OR+software)+sourcelang:eng&mode=ArtList&maxrecords=25&timespan=24h&sort=DateDesc&format=json';

const GDELT_FALLBACK_URL =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=technology+sourcelang:eng&mode=ArtList&maxrecords=15&timespan=6h&sort=DateDesc&format=json';

function loadCachedGdeltArticles() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(GDELT_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedGdeltArticles(articles) {
  try {
    if (typeof localStorage === 'undefined' || !Array.isArray(articles) || articles.length === 0) {
      return;
    }
    localStorage.setItem(GDELT_CACHE_KEY, JSON.stringify(articles.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }
}

function parseGdeltDate(seenDate) {
  if (typeof seenDate !== 'string') return null;
  const match = seenDate.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/
  );
  if (!match) return null;
  const [, y, m, d, hh, mm, ss] = match;
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`;
}

function safeParseGdeltJson(text) {
  const trimmed = (text || '').trim();
  if (!trimmed.startsWith('{')) {
    throw new Error(
      `GDELT returned non-JSON response: ${trimmed.slice(0, 80) || 'empty'}`
    );
  }
  return JSON.parse(trimmed);
}

export async function fetchGdeltArticles({ maxRecords = 25 } = {}) {
  const now = Date.now();
  const waitMs = MIN_GDELT_INTERVAL_MS - (now - lastGdeltCallMs);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastGdeltCallMs = Date.now();

  let data;
  try {
    const primaryUrl =
      maxRecords === 25
        ? GDELT_PRIMARY_URL
        : GDELT_PRIMARY_URL.replace('maxrecords=25', `maxrecords=${maxRecords}`);
    const res = await proxyFetch(primaryUrl);
    data = safeParseGdeltJson(res.text);
  } catch {
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const fallbackRes = await proxyFetch(GDELT_FALLBACK_URL);
      data = safeParseGdeltJson(fallbackRes.text);
    } catch {
      const cached = loadCachedGdeltArticles();
      return { articles: cached, fromCache: true };
    }
  }

  const rows = Array.isArray(data?.articles) ? data.articles : [];

  const articles = [];
  for (const row of rows) {
    if (!row?.url || !row?.title) continue;
    const article = buildUnifiedArticle({
      id: `gdelt-${row.url}`,
      title: row.title,
      description: null,
      url: row.url,
      publisher: row.domain || null,
      discoverySource: 'gdelt',
      publishedAt: parseGdeltDate(row.seendate) || new Date().toISOString(),
      thumbnailUrl: row.socialimage || null,
      language: row.language || 'English',
      country: row.sourcecountry || null,
      sourceType: 'Independent Reporting',
      contentStatus: 'headline_only',
    });
    if (article) articles.push(article);
  }

  if (articles.length > 0) {
    saveCachedGdeltArticles(articles);
  }

  return { articles };
}
