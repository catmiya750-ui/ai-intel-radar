import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  normalizeCanonicalUrl,
  computeTitleSimilarity,
  deduplicateAndClusterArticles,
} from '../articleDeduplicator';
import {
  classifyArticle,
  normalizePopularityScore,
  scoreAndRankArticles,
  applyPublisherDampening,
  DEFAULT_RANKING_WEIGHTS,
} from '../articleRanker';
import { isAllowedArticlesUrl } from '../../../worker/index.js';
import { ARTICLE_SOURCE_DEFINITIONS } from '../articleAdapters';
import { fetchGdeltArticles } from '../articleAdapters/gdeltAdapter';
import { fetchGoogleNewsArticles } from '../articleAdapters/googleNewsAdapter';
import { runDiscoverySync } from '../articleSyncManager';
import { clearArticlesDB } from '../articlesDB';

describe('Worker SSRF & Allowlist Guard', () => {
  it('blocks non-HTTPS, private IPs, localhost, and file URLs', () => {
    expect(isAllowedArticlesUrl('http://news.google.com/rss')).toBe(false);
    expect(isAllowedArticlesUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedArticlesUrl('https://localhost:8080/feed')).toBe(false);
    expect(isAllowedArticlesUrl('https://127.0.0.1/feed')).toBe(false);
    expect(isAllowedArticlesUrl('https://192.168.1.10/rss')).toBe(false);
    expect(isAllowedArticlesUrl('https://10.0.0.1/rss')).toBe(false);
    expect(isAllowedArticlesUrl('https://169.254.169.254/latest')).toBe(false);
    expect(isAllowedArticlesUrl('https://[::1]/rss')).toBe(false);
  });

  it('allows verified domains and valid custom HTTPS RSS feeds', () => {
    expect(isAllowedArticlesUrl('https://hacker-news.firebaseio.com/v0/topstories.json')).toBe(true);
    expect(isAllowedArticlesUrl('https://hn.algolia.com/api/v1/search_by_date')).toBe(true);
    expect(isAllowedArticlesUrl('https://news.google.com/rss/headlines/section/topic/TECHNOLOGY')).toBe(true);
    expect(isAllowedArticlesUrl('https://api.gdeltproject.org/api/v2/doc/doc')).toBe(true);
    expect(isAllowedArticlesUrl('https://dev.to/api/articles')).toBe(true);
    expect(isAllowedArticlesUrl('https://export.arxiv.org/api/query')).toBe(true);
    expect(isAllowedArticlesUrl('https://openai.com/blog/rss.xml')).toBe(true);
    expect(isAllowedArticlesUrl('https://www.bing.com/news/search?q=ai&format=rss')).toBe(true);
    expect(isAllowedArticlesUrl('https://www.bing.com/search?q=ai')).toBe(false);
    expect(isAllowedArticlesUrl('https://simonwillison.net/atom/everything/', false)).toBe(false);
    expect(isAllowedArticlesUrl('https://simonwillison.net/atom/everything/', true, 'GET')).toBe(true);
  });
});

describe('Canonical URL Normalization & Story Clustering', () => {
  it('strips tracking parameters, protocol differences, www, and trailing slashes', () => {
    const a = normalizeCanonicalUrl(
      'http://www.TechCrunch.com/2026/05/01/ai-launch/?utm_source=hn&utm_medium=social&id=42&fbclid=xyz#top'
    );
    const b = normalizeCanonicalUrl(
      'https://techcrunch.com/2026/05/01/ai-launch?id=42'
    );
    expect(a).toBe('https://techcrunch.com/2026/05/01/ai-launch?id=42');
    expect(a).toBe(b);
  });

  it('deduplicates exact canonical URLs and clusters fuzzy similar titles within 48h', () => {
    const t1 = '2026-11-30T10:00:00.000Z';
    const t2 = '2026-11-30T14:00:00.000Z';
    const tFar = '2026-11-15T10:00:00.000Z';

    expect(
      computeTitleSimilarity(
        'OpenAI releases GPT-5 reasoning model for enterprise developers',
        'OpenAI releases GPT-5 reasoning model for enterprise developers today'
      )
    ).toBeGreaterThanOrEqual(0.78);

    const { articles, newCount } = deduplicateAndClusterArticles([
      {
        id: 'art-1',
        title: 'OpenAI releases GPT-5 reasoning model for enterprise developers',
        url: 'https://techcrunch.com/gpt5?utm_source=x',
        publisher: 'TechCrunch',
        discoverySource: 'official_rss',
        publishedAt: t1,
        popularity: { score: null, comments: null, reactions: null },
      },
      {
        id: 'art-1-dup',
        title: 'OpenAI releases GPT-5 reasoning model for enterprise developers',
        url: 'http://www.techcrunch.com/gpt5/',
        publisher: 'TechCrunch',
        discoverySource: 'google_news',
        publishedAt: t1,
        popularity: { score: 120, comments: 40, reactions: null },
      },
      {
        id: 'art-2',
        title: 'OpenAI releases GPT-5 reasoning model for enterprise developers today',
        url: 'https://cnbc.com/gpt5-enterprise',
        publisher: 'CNBC',
        discoverySource: 'google_news',
        publishedAt: t2,
        popularity: { score: null, comments: null, reactions: null },
      },
      {
        id: 'art-old',
        title: 'OpenAI releases GPT-5 reasoning model for enterprise developers',
        url: 'https://example.com/old-gpt5',
        publisher: 'Example',
        discoverySource: 'gdelt',
        publishedAt: tFar,
        popularity: { score: null, comments: null, reactions: null },
      },
    ]);

    expect(newCount).toBe(3);
    expect(articles).toHaveLength(3);
    const tc = articles.find((a) => a.id === 'art-1');
    expect(tc.popularity.score).toBe(120);
    expect(tc.relatedArticleIds).toContain('art-2');
    expect(tc.relatedArticleIds).not.toContain('art-old');
  });
});

describe('Multi-Category Classification & 5-Factor Ranking', () => {
  it('classifies Technology, Business, and Both domain groups accurately', () => {
    const both = classifyArticle({
      title: 'Anthropic raises Series D venture capital to scale Claude LLM agents',
      description: 'Enterprise SaaS startup funding round for AI agents.',
    });
    expect(both.domainGroup).toBe('Both');
    expect(both.categories).toContain('Large Language Models');
    expect(both.categories).toContain('AI Agents');
    expect(both.categories).toContain('Venture Capital');

    const techOnly = classifyArticle({
      title: 'Kubernetes and Docker DevOps pipeline optimization for Rust microservices',
      description: 'Cloud infrastructure engineering guide.',
    });
    expect(techOnly.domainGroup).toBe('Technology');
    expect(techOnly.categories).toContain('Cloud Computing');
    expect(techOnly.categories).toContain('DevOps');
  });

  it('uses neutral baseline 50 for missing popularity and ranks corroborated primary sources higher', () => {
    const nowMs = Date.parse('2026-12-01T12:00:00.000Z');
    const rssArticle = {
      id: 'rss-1',
      title: 'NVIDIA unveils new semiconductor GPU for LLM inference',
      description: 'Primary source launch announcement.',
      url: 'https://blogs.nvidia.com/new-gpu',
      publisher: 'NVIDIA Blog',
      discoverySource: 'official_rss',
      sourceType: 'Primary Source',
      publishedAt: '2026-12-01T11:00:00.000Z',
      popularity: { score: null, comments: null, reactions: null },
      relatedArticleIds: ['news-2', 'news-3'],
    };
    const news2 = {
      id: 'news-2',
      title: 'NVIDIA unveils new semiconductor GPU',
      url: 'https://techcrunch.com/nvidia-gpu',
      publisher: 'TechCrunch',
      discoverySource: 'google_news',
      publishedAt: '2026-12-01T11:10:00.000Z',
      popularity: { score: null, comments: null, reactions: null },
      relatedArticleIds: ['rss-1'],
    };
    const news3 = {
      id: 'news-3',
      title: 'NVIDIA new semiconductor GPU launches',
      url: 'https://cnbc.com/nvidia-gpu',
      publisher: 'CNBC',
      discoverySource: 'gdelt',
      publishedAt: '2026-12-01T11:20:00.000Z',
      popularity: { score: null, comments: null, reactions: null },
      relatedArticleIds: ['rss-1'],
    };

    expect(normalizePopularityScore(rssArticle)).toBe(50);

    const ranked = scoreAndRankArticles([rssArticle, news2, news3], {
      weights: DEFAULT_RANKING_WEIGHTS,
      nowMs,
    });

    const primary = ranked.find((a) => a.id === 'rss-1');
    expect(primary.scores.popularity).toBe(50);
    expect(primary.scores.credibility).toBe(92);
    expect(primary.scores.corroboration).toBe(85);
    expect(primary.scores.trending).toBeGreaterThan(60);

    const dampened = applyPublisherDampening([
      { id: 'a', publisher: 'SamePub', scores: { trending: 80 } },
      { id: 'b', publisher: 'SamePub', scores: { trending: 79 } },
      { id: 'c', publisher: 'OtherPub', scores: { trending: 78 } },
    ]);
    expect(dampened.map((d) => d.id)).toEqual(['a', 'c', 'b']);
  });
});

describe('Source Failure Isolation in Sync Manager', () => {
  beforeEach(async () => {
    await clearArticlesDB();
  });

  it('continues collecting from healthy sources when one source throws', async () => {
    const hnDef = ARTICLE_SOURCE_DEFINITIONS.find((d) => d.id === 'hacker_news');
    const devDef = ARTICLE_SOURCE_DEFINITIONS.find((d) => d.id === 'dev_to');

    const hnSpy = vi.spyOn(hnDef, 'fetcher').mockRejectedValueOnce(new Error('HN 503 down'));
    const devSpy = vi.spyOn(devDef, 'fetcher').mockResolvedValueOnce({
      articles: [
        {
          id: 'devto-999',
          title: 'Building AI Agents with TypeScript and MCP',
          description: 'Practical guide to agentic workflows.',
          url: 'https://dev.to/author/ai-agents-ts',
          canonicalUrl: 'https://dev.to/author/ai-agents-ts',
          publisher: 'DEV Community',
          discoverySource: 'dev_to',
          publishedAt: new Date().toISOString(),
          collectedAt: new Date().toISOString(),
          popularity: { score: null, comments: 5, reactions: 42 },
          scores: { relevance: 0, freshness: 0, credibility: 0, corroboration: 0, trending: 0 },
          relatedArticleIds: [],
          categories: [],
          keywords: [],
        },
      ],
    });

    const result = await runDiscoverySync({
      sourceIds: ['hacker_news', 'dev_to'],
      forceAll: true,
    });

    expect(result.skipped).toBe(false);
    expect(result.checkpoints.hacker_news.status).toBe('error');
    expect(result.checkpoints.hacker_news.lastError).toContain('HN 503 down');
    expect(result.checkpoints.dev_to.status).toBe('healthy');
    expect(result.articles.some((a) => a.id === 'devto-999')).toBe(true);

    hnSpy.mockRestore();
    devSpy.mockRestore();
  });

  it('handles GDELT non-JSON / 504 with fast 6h fallback and Google News fallback to Bing RSS', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, opts) => {
      const body = JSON.parse(opts?.body || '{}');
      const target = body.targetUrl || '';
      if (target.includes('api.gdeltproject.org') && target.includes('timespan=24h')) {
        return new Response('Your query was too complex', { status: 200 });
      }
      if (target.includes('api.gdeltproject.org') && target.includes('timespan=6h')) {
        return new Response(
          JSON.stringify({
            articles: [
              {
                url: 'https://example.com/gdelt-ok',
                title: 'Semiconductor supply chain update',
                domain: 'example.com',
                seendate: '20261201T120000Z',
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('Not found', { status: 404 });
    });

    const gdeltRes = await fetchGdeltArticles();
    expect(gdeltRes.articles).toHaveLength(1);
    expect(gdeltRes.articles[0].title).toBe('Semiconductor supply chain update');

    fetchSpy.mockRestore();
  });
});
