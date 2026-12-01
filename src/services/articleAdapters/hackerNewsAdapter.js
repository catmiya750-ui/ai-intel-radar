import {
  buildUnifiedArticle,
  extractHostname,
  mapWithConcurrency,
  proxyFetch,
} from './proxyClient';

const HN_BASE = 'https://hacker-news.firebaseio.com/v0';

export async function fetchHackerNewsArticles({ limit = 30 } = {}) {
  const [topRes, newRes] = await Promise.all([
    proxyFetch(`${HN_BASE}/topstories.json`),
    proxyFetch(`${HN_BASE}/newstories.json`),
  ]);

  const topIds = JSON.parse(topRes.text || '[]').slice(0, Math.ceil(limit * 0.7));
  const newIds = JSON.parse(newRes.text || '[]').slice(0, Math.ceil(limit * 0.4));
  const uniqueIds = Array.from(new Set([...topIds, ...newIds])).slice(0, limit);

  const items = await mapWithConcurrency(uniqueIds, 6, async (id) => {
    const res = await proxyFetch(`${HN_BASE}/item/${id}.json`);
    return JSON.parse(res.text || 'null');
  });

  const articles = [];
  for (const item of items) {
    if (!item || item.type !== 'story' || item.deleted || item.dead || !item.title) {
      continue;
    }
    const storyUrl = item.url || `https://news.ycombinator.com/item?id=${item.id}`;
    const publishedAt = item.time
      ? new Date(item.time * 1000).toISOString()
      : new Date().toISOString();

    const article = buildUnifiedArticle({
      id: `hn-${item.id}`,
      externalId: String(item.id),
      title: item.title,
      description: item.text || null,
      url: storyUrl,
      publisher: item.url ? extractHostname(item.url) : 'Hacker News',
      discoverySource: 'hacker_news',
      author: item.by || null,
      publishedAt,
      popularity: {
        score: typeof item.score === 'number' ? item.score : null,
        comments: typeof item.descendants === 'number' ? item.descendants : null,
        reactions: null,
      },
      sourceType: 'Community Opinion',
      contentStatus: item.text ? 'excerpt' : 'headline_only',
    });
    if (article) articles.push(article);
  }

  return { articles };
}
