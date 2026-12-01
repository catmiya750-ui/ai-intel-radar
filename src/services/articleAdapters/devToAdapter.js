import {
  buildUnifiedArticle,
  mapWithConcurrency,
  proxyFetch,
} from './proxyClient';

const DEVTO_TAGS = ['ai', 'programming', 'webdev', 'devops', 'dataengineering'];

export async function fetchDevToArticles({ perTag = 12 } = {}) {
  const batches = await mapWithConcurrency(DEVTO_TAGS, 3, async (tag) => {
    const res = await proxyFetch(
      `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=${perTag}`
    );
    const items = JSON.parse(res.text || '[]');
    return Array.isArray(items) ? items : [];
  });

  const seenIds = new Set();
  const articles = [];

  for (const list of batches) {
    for (const item of list) {
      if (!item || seenIds.has(item.id) || !item.url || !item.title) continue;
      seenIds.add(item.id);

      const article = buildUnifiedArticle({
        id: `devto-${item.id}`,
        externalId: String(item.id),
        title: item.title,
        description: item.description || null,
        url: item.url,
        publisher: 'DEV Community',
        discoverySource: 'dev_to',
        author: item.user?.name || item.user?.username || null,
        publishedAt: item.published_at || new Date().toISOString(),
        keywords: Array.isArray(item.tag_list) ? item.tag_list : [],
        domainGroup: 'Technology',
        thumbnailUrl: item.cover_image || item.social_image || null,
        language: 'en',
        popularity: {
          score: null,
          comments:
            typeof item.comments_count === 'number' ? item.comments_count : null,
          reactions:
            typeof item.positive_reactions_count === 'number'
              ? item.positive_reactions_count
              : null,
        },
        sourceType: 'Community Opinion',
        contentStatus: item.description ? 'excerpt' : 'headline_only',
      });
      if (article) articles.push(article);
    }
  }

  return { articles };
}
