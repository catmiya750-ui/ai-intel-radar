import { buildUnifiedArticle, proxyFetch } from './proxyClient';

let lastGdeltCallMs = 0;
const MIN_GDELT_INTERVAL_MS = 5000;

function parseGdeltDate(seenDate) {
  if (typeof seenDate !== 'string') return null;
  const match = seenDate.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/
  );
  if (!match) return null;
  const [, y, m, d, hh, mm, ss] = match;
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`;
}

export async function fetchGdeltArticles({ maxRecords = 40 } = {}) {
  const now = Date.now();
  const waitMs = MIN_GDELT_INTERVAL_MS - (now - lastGdeltCallMs);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastGdeltCallMs = Date.now();

  const query =
    '(artificial intelligence OR generative ai OR technology OR startup OR semiconductor OR cloud computing) sourcelang:eng';
  const params = new URLSearchParams({
    query,
    mode: 'ArtList',
    maxrecords: String(maxRecords),
    format: 'json',
    sort: 'DateDesc',
  });

  const res = await proxyFetch(
    `https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`
  );
  const data = JSON.parse(res.text || '{}');
  const rows = Array.isArray(data.articles) ? data.articles : [];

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

  return { articles };
}
