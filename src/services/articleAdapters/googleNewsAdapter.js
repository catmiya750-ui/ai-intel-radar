import {
  buildUnifiedArticle,
  parseXmlFeed,
  proxyFetch,
} from './proxyClient';

const GOOGLE_NEWS_FEEDS = [
  {
    id: 'gnews-tech',
    url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en',
    domainGroup: 'Technology',
  },
  {
    id: 'gnews-business',
    url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
    domainGroup: 'Business',
  },
];

function extractPublisherAndTitle(rawTitle, sourceName) {
  if (sourceName) {
    const suffix = ` - ${sourceName}`;
    const cleanTitle = rawTitle.endsWith(suffix)
      ? rawTitle.slice(0, -suffix.length).trim()
      : rawTitle.trim();
    return { title: cleanTitle, publisher: sourceName };
  }
  const idx = rawTitle.lastIndexOf(' - ');
  if (idx > 12) {
    return {
      title: rawTitle.slice(0, idx).trim(),
      publisher: rawTitle.slice(idx + 3).trim(),
    };
  }
  return { title: rawTitle.trim(), publisher: 'Google News' };
}

export async function fetchGoogleNewsArticles({ searchQuery = '' } = {}) {
  const feeds = [...GOOGLE_NEWS_FEEDS];
  if (searchQuery.trim()) {
    feeds.push({
      id: 'gnews-search',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        searchQuery.trim()
      )}&hl=en-US&gl=US&ceid=US:en`,
      domainGroup: 'Both',
    });
  }

  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const res = await proxyFetch(feed.url);
      const parsed = parseXmlFeed(res.text);
      return parsed.map((item) => ({ ...item, domainGroup: feed.domainGroup }));
    })
  );

  const articles = [];
  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const { title, publisher } = extractPublisherAndTitle(
        item.title || '',
        item.sourceName
      );
      const pubDateMs = Date.parse(item.pubDate || '');
      const article = buildUnifiedArticle({
        id: `gnews-${item.guid || item.link}`,
        externalId: item.guid || null,
        title,
        description: item.description || null,
        url: item.link,
        publisher,
        discoverySource: 'google_news',
        publishedAt: Number.isNaN(pubDateMs)
          ? new Date().toISOString()
          : new Date(pubDateMs).toISOString(),
        domainGroup: item.domainGroup,
        language: 'en',
        sourceType: 'Independent Reporting',
        contentStatus: item.description ? 'excerpt' : 'headline_only',
      });
      if (article) articles.push(article);
    }
  }

  if (articles.length === 0 && results.every((r) => r.status === 'rejected')) {
    throw new Error('All Google News RSS feeds failed');
  }

  return { articles };
}
