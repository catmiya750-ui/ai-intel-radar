import {
  buildUnifiedArticle,
  mapWithConcurrency,
  parseXmlFeed,
  proxyFetch,
} from './proxyClient';

export const DEFAULT_OFFICIAL_RSS_FEEDS = [
  {
    id: 'rss-openai',
    name: 'OpenAI Blog',
    url: 'https://openai.com/blog/rss.xml',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-google-ai',
    name: 'Google AI Blog',
    url: 'https://blog.google/technology/ai/rss/',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-deepmind',
    name: 'Google DeepMind',
    url: 'https://deepmind.google/blog/rss.xml',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-microsoft-research',
    name: 'Microsoft Research',
    url: 'https://www.microsoft.com/en-us/research/feed/',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-aws',
    name: 'AWS Blog',
    url: 'https://aws.amazon.com/blogs/aws/feed/',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-nvidia',
    name: 'NVIDIA Blog',
    url: 'https://blogs.nvidia.com/feed/',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-huggingface',
    name: 'Hugging Face Blog',
    url: 'https://huggingface.co/blog/feed.xml',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-github',
    name: 'GitHub Blog',
    url: 'https://github.blog/feed/',
    domainGroup: 'Technology',
    sourceType: 'Primary Source',
    enabled: true,
  },
  {
    id: 'rss-techcrunch',
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    domainGroup: 'Both',
    sourceType: 'Independent Reporting',
    enabled: true,
  },
  {
    id: 'rss-mit-tech-review',
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/feed/',
    domainGroup: 'Technology',
    sourceType: 'Independent Reporting',
    enabled: true,
  },
  {
    id: 'rss-cnbc-tech',
    name: 'CNBC Tech',
    url: 'https://www.cnbc.com/id/19854910/device/rss/rss.html',
    domainGroup: 'Business',
    sourceType: 'Independent Reporting',
    enabled: true,
  },
];

export async function fetchOfficialRssArticles({
  feeds = DEFAULT_OFFICIAL_RSS_FEEDS,
  customFeeds = [],
  feedHttpCache = {},
} = {}) {
  const combinedFeeds = [
    ...feeds.filter((f) => f && f.enabled !== false && f.url),
    ...customFeeds
      .filter((f) => f && f.enabled !== false && f.url)
      .map((f) => ({ ...f, isCustom: true })),
  ];

  const nextHttpCache = { ...feedHttpCache };
  const feedResults = await mapWithConcurrency(
    combinedFeeds,
    4,
    async (feed) => {
      const cachedMeta = feedHttpCache[feed.url] || {};
      const res = await proxyFetch(feed.url, {
        allowCustomRss: Boolean(feed.isCustom),
        etag: cachedMeta.etag || null,
        lastModified: cachedMeta.lastModified || null,
      });

      if (res.etag || res.lastModified) {
        nextHttpCache[feed.url] = {
          etag: res.etag,
          lastModified: res.lastModified,
        };
      }

      if (res.notModified) return [];
      const items = parseXmlFeed(res.text).slice(0, 15);
      return items.map((item) => ({ item, feed }));
    }
  );

  const articles = [];
  for (const batch of feedResults) {
    for (const { item, feed } of batch) {
      if (!item.link || !item.title) continue;
      const pubDateMs = Date.parse(item.pubDate || '');
      const updDateMs = Date.parse(item.updated || '');

      const article = buildUnifiedArticle({
        id: `rss-${feed.id || feed.name}-${item.guid || item.link}`,
        externalId: item.guid || null,
        title: item.title,
        description: item.description || null,
        url: item.link,
        publisher: feed.name || item.sourceName || null,
        discoverySource: 'official_rss',
        author: item.author || null,
        publishedAt: Number.isNaN(pubDateMs)
          ? new Date().toISOString()
          : new Date(pubDateMs).toISOString(),
        updatedAt: Number.isNaN(updDateMs)
          ? null
          : new Date(updDateMs).toISOString(),
        domainGroup: feed.domainGroup || 'Technology',
        keywords: item.categories || [],
        thumbnailUrl: item.thumbnailUrl || null,
        language: 'en',
        sourceType: feed.sourceType || (feed.isCustom ? 'Independent Reporting' : 'Primary Source'),
        contentStatus: item.description ? 'excerpt' : 'headline_only',
      });
      if (article) articles.push(article);
    }
  }

  return { articles, feedHttpCache: nextHttpCache };
}
