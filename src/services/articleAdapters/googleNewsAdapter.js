import {
  buildUnifiedArticle,
  extractHostname,
  parseXmlFeed,
  proxyFetch,
} from './proxyClient';

const GOOGLE_NEWS_FEEDS = [
  {
    id: 'gnews-tech',
    url: 'https://news.google.com/rss/search?q=(AI+OR+technology+OR+software+OR+semiconductor)+when:2d&hl=en-US&gl=US&ceid=US:en',
    domainGroup: 'Technology',
  },
  {
    id: 'gnews-business',
    url: 'https://news.google.com/rss/search?q=(startup+OR+venture+capital+OR+tech+earnings+OR+SaaS)+when:2d&hl=en-US&gl=US&ceid=US:en',
    domainGroup: 'Business',
  },
];

const BING_NEWS_FALLBACK_FEEDS = [
  {
    id: 'bing-tech',
    url: 'https://www.bing.com/news/search?q=artificial+intelligence+technology&format=rss',
    domainGroup: 'Technology',
  },
  {
    id: 'bing-business',
    url: 'https://www.bing.com/news/search?q=tech+startups+business&format=rss',
    domainGroup: 'Business',
  },
];

function extractPublisherAndTitle(rawTitle, sourceName, link) {
  const titleStr = String(rawTitle || '').trim();
  if (sourceName) {
    const suffix = ` - ${sourceName}`;
    const cleanTitle = titleStr.endsWith(suffix)
      ? titleStr.slice(0, -suffix.length).trim()
      : titleStr;
    return { title: cleanTitle, publisher: sourceName };
  }
  const idx = titleStr.lastIndexOf(' - ');
  if (idx > 12) {
    return {
      title: titleStr.slice(0, idx).trim(),
      publisher: titleStr.slice(idx + 3).trim(),
    };
  }
  return {
    title: titleStr,
    publisher: extractHostname(link) || 'News Feed',
  };
}

async function fetchFeedBatch(feeds) {
  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const res = await proxyFetch(feed.url);
      const parsed = parseXmlFeed(res.text);
      return parsed.map((item) => ({ ...item, domainGroup: feed.domainGroup }));
    })
  );

  const items = [];
  const errors = [];
  for (const r of results) {
    if (r.status === 'fulfilled') {
      items.push(...r.value);
    } else {
      errors.push(r.reason?.message || 'Feed fetch failed');
    }
  }
  return { items, errors };
}

export async function fetchGoogleNewsArticles({ searchQuery = '' } = {}) {
  const googleFeeds = [...GOOGLE_NEWS_FEEDS];
  if (searchQuery.trim()) {
    googleFeeds.push({
      id: 'gnews-search',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        searchQuery.trim()
      )}&hl=en-US&gl=US&ceid=US:en`,
      domainGroup: 'Both',
    });
  }

  let { items, errors: googleErrors } = await fetchFeedBatch(googleFeeds);

  // Automatic free fallback to Bing News RSS if Google News fails or returns empty
  if (items.length === 0) {
    const bingRes = await fetchFeedBatch(BING_NEWS_FALLBACK_FEEDS);
    if (bingRes.items.length > 0) {
      items = bingRes.items;
    } else {
      const allErrors = [...googleErrors, ...bingRes.errors];
      throw new Error(
        `Google News & Bing News RSS failed: ${allErrors.join('; ') || 'No items'}`
      );
    }
  }

  const articles = [];
  for (const item of items) {
    const { title, publisher } = extractPublisherAndTitle(
      item.title || '',
      item.sourceName,
      item.link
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

  return { articles };
}
