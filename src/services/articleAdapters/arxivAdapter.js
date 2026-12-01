import {
  buildUnifiedArticle,
  parseXmlFeed,
  proxyFetch,
} from './proxyClient';

export async function fetchArxivArticles({ maxResults = 30 } = {}) {
  const url = `https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&start=0&max_results=${maxResults}&sortBy=submittedDate&sortOrder=descending`;
  const res = await proxyFetch(url);
  const entries = parseXmlFeed(res.text);

  const articles = [];
  for (const entry of entries) {
    const absUrl = entry.link || entry.guid;
    if (!absUrl || !entry.title) continue;
    const pubDateMs = Date.parse(entry.pubDate || '');
    const updDateMs = Date.parse(entry.updated || '');

    const article = buildUnifiedArticle({
      id: `arxiv-${entry.guid || absUrl}`,
      externalId: entry.guid || null,
      title: entry.title,
      description: entry.description || null,
      url: absUrl,
      publisher: 'arXiv',
      discoverySource: 'arxiv',
      author: entry.author || null,
      publishedAt: Number.isNaN(pubDateMs)
        ? new Date().toISOString()
        : new Date(pubDateMs).toISOString(),
      updatedAt: Number.isNaN(updDateMs)
        ? null
        : new Date(updDateMs).toISOString(),
      categories: ['Research and Innovation', 'Artificial Intelligence'],
      keywords: [
        ...(entry.categories || []),
        ...(entry.pdfLink ? [`pdf:${entry.pdfLink}`] : []),
      ],
      domainGroup: 'Technology',
      language: 'en',
      sourceType: 'Research Preprint',
      contentStatus: entry.description ? 'excerpt' : 'headline_only',
    });
    if (article) articles.push(article);
  }

  return { articles };
}
