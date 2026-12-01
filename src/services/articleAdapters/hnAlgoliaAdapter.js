import {
  buildUnifiedArticle,
  extractHostname,
  proxyFetch,
} from './proxyClient';

export async function fetchHnAlgoliaArticles({
  query = '',
  hitsPerPage = 35,
} = {}) {
  const params = new URLSearchParams({
    tags: 'story',
    hitsPerPage: String(hitsPerPage),
  });
  if (query.trim()) {
    params.set('query', query.trim());
  }

  const res = await proxyFetch(
    `https://hn.algolia.com/api/v1/search_by_date?${params.toString()}`
  );
  const data = JSON.parse(res.text || '{}');
  const hits = Array.isArray(data.hits) ? data.hits : [];

  const articles = [];
  for (const hit of hits) {
    const title = hit.title || hit.story_title;
    if (!title) continue;
    const url =
      hit.url ||
      hit.story_url ||
      `https://news.ycombinator.com/item?id=${hit.objectID}`;

    const article = buildUnifiedArticle({
      id: `hn-algolia-${hit.objectID}`,
      externalId: String(hit.objectID),
      title,
      description: hit.story_text || null,
      url,
      publisher: hit.url ? extractHostname(hit.url) : 'Hacker News',
      discoverySource: 'hn_algolia',
      author: hit.author || null,
      publishedAt: hit.created_at || new Date().toISOString(),
      popularity: {
        score: typeof hit.points === 'number' ? hit.points : null,
        comments: typeof hit.num_comments === 'number' ? hit.num_comments : null,
        reactions: null,
      },
      sourceType: 'Community Opinion',
      contentStatus: hit.story_text ? 'excerpt' : 'headline_only',
    });
    if (article) articles.push(article);
  }

  return { articles };
}
