import { extractSkillsFromText } from './skillExtractor';

export const DEFAULT_RANKING_WEIGHTS = {
  relevance: 0.3,
  freshness: 0.25,
  popularity: 0.2,
  credibility: 0.15,
  corroboration: 0.1,
};

export const DEFAULT_TAXONOMY = {
  Technology: {
    'Artificial Intelligence': ['artificial intelligence', 'ai ', ' ai', 'agi', 'frontier model'],
    'Generative AI': ['generative ai', 'genai', 'diffusion', 'text-to-image', 'text-to-video', 'multimodal'],
    'Large Language Models': ['llm', 'large language model', 'gpt', 'claude', 'gemini', 'llama', 'mistral', 'qwen', 'deepseek', 'transformer'],
    'AI Agents': ['ai agent', 'agentic', 'multi-agent', 'mcp', 'tool use', 'autonomous agent'],
    'Machine Learning': ['machine learning', 'ml ', 'reinforcement learning', 'fine-tuning', 'rlhf', 'training run'],
    'Deep Learning': ['deep learning', 'neural network', 'backpropagation', 'pytorch', 'jax', 'attention mechanism'],
    'Data Engineering': ['data engineering', 'data pipeline', 'etl', 'spark', 'kafka', 'warehouse', 'lakehouse', 'dbt', 'sql'],
    'Software Engineering': ['software engineering', 'architecture', 'testing', 'refactoring', 'code review', 'compiler', 'sdk'],
    'System Design': ['system design', 'distributed system', 'consensus', 'latency', 'throughput', 'scalability', 'caching'],
    'Cloud Computing': ['cloud', 'aws', 'azure', 'gcp', 'kubernetes', 'serverless', 'cloudflare', 'edge computing'],
    'Cybersecurity': ['cybersecurity', 'vulnerability', 'cve', 'zero-day', 'ransomware', 'encryption', 'auth', 'infosec'],
    'Programming': ['programming', 'typescript', 'javascript', 'python', 'rust', 'golang', 'react', 'webdev'],
    'DevOps': ['devops', 'ci/cd', 'docker', 'terraform', 'observability', 'sre', 'deployment'],
    'Robotics': ['robotics', 'humanoid', 'robot', 'embodied ai', 'autonomous vehicle', 'drone'],
    'Semiconductor Technology': ['semiconductor', 'nvidia', 'gpu', 'tpu', 'chip', 'tsmc', 'asic', 'hbm', 'amd', 'intel'],
    'Research and Innovation': ['arxiv', 'paper', 'preprint', 'benchmark', 'ablation', 'researchers'],
    'Open Source': ['open source', 'open-source', 'apache 2.0', 'mit license', 'github', 'hugging face', 'open weights'],
    'Emerging Technologies': ['quantum computing', 'biotech', 'ar/vr', 'spatial computing', 'photonics', 'fusion'],
  },
  Business: {
    'Startups': ['startup', 'founder', 'yc', 'y combinator', 'seed round', 'early-stage'],
    'Venture Capital': ['venture capital', 'vc ', 'a16z', 'sequoia', 'accel', 'general catalyst', 'investor'],
    'Funding and Investments': ['raised', 'series a', 'series b', 'series c', 'funding', 'valuation', 'investment'],
    'SaaS': ['saas', 'b2b', 'arr', 'subscription', 'churn', 'seat-based'],
    'Entrepreneurship': ['entrepreneur', 'bootstrapped', 'indie hacker', 'solopreneur', 'go-to-market', 'gtm'],
    'Business Strategy': ['strategy', 'pricing', 'monetization', 'moat', 'partnership', 'pivot'],
    'Acquisitions and Mergers': ['acquisition', 'acquire', 'merger', 'm&a', 'buyout'],
    'Financial Markets': ['stock', 'ipo', 'nasdaq', 'earnings', 'revenue', 'quarterly', 'market cap'],
    'Global Economy': ['economy', 'gdp', 'tariff', 'regulation', 'antitrust', 'inflation', 'macro'],
    'Enterprise Technology': ['enterprise', 'cio', 'fortune 500', 'erp', 'crm', 'compliance'],
    'Digital Transformation': ['digital transformation', 'automation', 'modernization', 'legacy migration'],
    'Industry Trends': ['market share', 'adoption', 'survey', 'forecast', 'outlook', 'report'],
    'Technology Companies': ['openai', 'anthropic', 'google', 'microsoft', 'meta', 'apple', 'amazon', 'nvidia'],
    'Product Launches': ['launches', 'announced', 'introduces', 'unveils', 'general availability', 'release'],
  },
};

const PRIMARY_DOMAINS = new Set([
  'openai.com',
  'blog.google',
  'deepmind.google',
  'microsoft.com',
  'aws.amazon.com',
  'blogs.nvidia.com',
  'huggingface.co',
  'github.blog',
]);

const REPORTING_DOMAINS = new Set([
  'techcrunch.com',
  'technologyreview.com',
  'cnbc.com',
  'reuters.com',
  'bloomberg.com',
  'theverge.com',
  'arstechnica.com',
  'wired.com',
  'ft.com',
  'wsj.com',
]);

export function classifyArticle(article, taxonomy = DEFAULT_TAXONOMY) {
  const haystack = ` ${article.title || ''} ${article.description || ''} ${(
    article.keywords || []
  ).join(' ')} `.toLowerCase();

  const matchedTech = [];
  const matchedBiz = [];
  const matchedKeywords = new Set(article.keywords || []);

  for (const [cat, terms] of Object.entries(taxonomy.Technology || {})) {
    for (const term of terms) {
      if (haystack.includes(term.toLowerCase())) {
        matchedTech.push(cat);
        matchedKeywords.add(term.trim());
        break;
      }
    }
  }

  for (const [cat, terms] of Object.entries(taxonomy.Business || {})) {
    for (const term of terms) {
      if (haystack.includes(term.toLowerCase())) {
        matchedBiz.push(cat);
        matchedKeywords.add(term.trim());
        break;
      }
    }
  }

  const categories = Array.from(
    new Set([...(article.categories || []), ...matchedTech, ...matchedBiz])
  );

  let domainGroup = article.domainGroup || 'Technology';
  if (matchedTech.length > 0 && matchedBiz.length > 0) {
    domainGroup = 'Both';
  } else if (matchedBiz.length > 0 && matchedTech.length === 0) {
    domainGroup = 'Business';
  } else if (matchedTech.length > 0) {
    domainGroup = 'Technology';
  }

  return {
    categories,
    domainGroup,
    keywords: Array.from(matchedKeywords).slice(0, 12),
    matchCount: matchedTech.length + matchedBiz.length,
  };
}

export function classifySourceCredibility(article) {
  if (article.discoverySource === 'arxiv' || article.sourceType === 'Research Preprint') {
    return {
      sourceType: 'Research Preprint',
      credibilityScore: 85,
      verificationStatus: 'preprint',
    };
  }

  let host = '';
  try {
    host = new URL(article.url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    host = '';
  }

  if (
    article.sourceType === 'Primary Source' ||
    PRIMARY_DOMAINS.has(host) ||
    Array.from(PRIMARY_DOMAINS).some((d) => host.endsWith(`.${d}`))
  ) {
    return {
      sourceType: 'Primary Source',
      credibilityScore: 92,
      verificationStatus: 'primary',
    };
  }

  if (
    article.sourceType === 'Independent Reporting' ||
    article.discoverySource === 'google_news' ||
    article.discoverySource === 'gdelt' ||
    REPORTING_DOMAINS.has(host) ||
    Array.from(REPORTING_DOMAINS).some((d) => host.endsWith(`.${d}`))
  ) {
    return {
      sourceType: 'Independent Reporting',
      credibilityScore: 78,
      verificationStatus: 'reported',
    };
  }

  if (
    article.sourceType === 'Community Opinion' ||
    article.discoverySource === 'hacker_news' ||
    article.discoverySource === 'hn_algolia' ||
    article.discoverySource === 'dev_to'
  ) {
    return {
      sourceType: 'Community Opinion',
      credibilityScore: 62,
      verificationStatus: 'community',
    };
  }

  return {
    sourceType: 'Unverified',
    credibilityScore: 42,
    verificationStatus: 'unverified',
  };
}

export function normalizePopularityScore(article) {
  const score = article.popularity?.score;
  const comments = article.popularity?.comments;
  const reactions = article.popularity?.reactions;

  if (score === null && comments === null && reactions === null) {
    // Missing popularity (RSS, GDELT, Google News, arXiv): neutral baseline 50
    return 50;
  }

  if (article.discoverySource === 'dev_to') {
    const raw = (reactions || 0) + (comments || 0) * 2;
    if (raw <= 0) return 50;
    return Math.min(100, Math.round((Math.log10(raw + 1) / Math.log10(250)) * 100));
  }

  const raw = (score || 0) + (comments || 0) * 1.5;
  if (raw <= 0) return 50;
  return Math.min(100, Math.round((Math.log10(raw + 1) / Math.log10(500)) * 100));
}

export function computeFreshnessScore(publishedAt, nowMs = Date.now()) {
  const pubMs = Date.parse(publishedAt || '');
  if (Number.isNaN(pubMs)) return 40;
  const ageHours = Math.max(0, (nowMs - pubMs) / 3600000);
  // Exponential time decay (half-life ~17h)
  return Math.max(5, Math.min(100, Math.round(100 * Math.exp(-ageHours / 24))));
}

export function computeCorroborationScore(article, allArticlesMap = null) {
  const related = article.relatedArticleIds || [];
  if (related.length === 0) return 30;
  if (!allArticlesMap) {
    return Math.min(100, 45 + related.length * 20);
  }
  const publishers = new Set([article.publisher || article.discoverySource]);
  for (const id of related) {
    const rel = allArticlesMap.get(id);
    if (rel) publishers.add(rel.publisher || rel.discoverySource);
  }
  const count = publishers.size;
  if (count >= 4) return 100;
  if (count === 3) return 85;
  if (count === 2) return 65;
  return 30;
}

export function normalizeWeights(weights = DEFAULT_RANKING_WEIGHTS) {
  const raw = {
    relevance: Math.max(0, Number(weights.relevance) || 0),
    freshness: Math.max(0, Number(weights.freshness) || 0),
    popularity: Math.max(0, Number(weights.popularity) || 0),
    credibility: Math.max(0, Number(weights.credibility) || 0),
    corroboration: Math.max(0, Number(weights.corroboration) || 0),
  };
  const sum =
    raw.relevance +
    raw.freshness +
    raw.popularity +
    raw.credibility +
    raw.corroboration;
  if (sum <= 0) return { ...DEFAULT_RANKING_WEIGHTS };
  return {
    relevance: raw.relevance / sum,
    freshness: raw.freshness / sum,
    popularity: raw.popularity / sum,
    credibility: raw.credibility / sum,
    corroboration: raw.corroboration / sum,
  };
}

export function scoreAndRankArticles(
  articles = [],
  {
    taxonomy = DEFAULT_TAXONOMY,
    weights = DEFAULT_RANKING_WEIGHTS,
    nowMs = Date.now(),
    gapSkillIds = [],
  } = {}
) {
  const w = normalizeWeights(weights);
  const byId = new Map(articles.map((a) => [a.id, a]));
  const gapSet = new Set(gapSkillIds || []);

  return articles.map((article) => {
    const classification = classifyArticle(article, taxonomy);
    const credibility = classifySourceCredibility(article);

    const relevance = Math.min(
      100,
      35 + classification.matchCount * 16 + (classification.categories.length > 0 ? 12 : 0)
    );
    const freshness = computeFreshnessScore(article.publishedAt, nowMs);
    const popularity = normalizePopularityScore(article);
    const corroboration = computeCorroborationScore(article, byId);

    let personalFit = 0;
    if (gapSet.size > 0) {
      const articleSkills = extractSkillsFromText(
        `${article.title || ''} ${article.description || ''} ${(article.keywords || []).join(' ')}`
      );
      const matches = articleSkills.filter((sid) => gapSet.has(sid)).length;
      personalFit = matches >= 2 ? 15 : matches === 1 ? 8 : 0;
    }

    const baseTrending = Math.round(
      relevance * w.relevance +
        freshness * w.freshness +
        popularity * w.popularity +
        credibility.credibilityScore * w.credibility +
        corroboration * w.corroboration
    );

    return {
      ...article,
      categories: classification.categories,
      domainGroup: classification.domainGroup,
      keywords: classification.keywords,
      sourceType: credibility.sourceType,
      verificationStatus: credibility.verificationStatus,
      scores: {
        relevance,
        freshness,
        popularity,
        credibility: credibility.credibilityScore,
        corroboration,
        personalFit,
        trending: Math.max(0, Math.min(100, baseTrending + personalFit)),
      },
    };
  });
}

export function applyPublisherDampening(sortedArticles = []) {
  const seenPublisherCount = new Map();
  return [...sortedArticles]
    .map((article) => {
      const pub = (article.publisher || article.discoverySource || 'unknown').toLowerCase();
      const count = seenPublisherCount.get(pub) || 0;
      seenPublisherCount.set(pub, count + 1);
      const dampened = (article.scores?.trending || 0) - count * 5;
      return { article, dampened };
    })
    .sort((a, b) => b.dampened - a.dampened)
    .map((entry) => entry.article);
}
