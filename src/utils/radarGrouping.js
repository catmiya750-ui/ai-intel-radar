import { generateEasySummary } from './easySummarizer';

export const WEEKLY_BRIEF_CACHE_KEY = 'ai_tech_intel_weekly_brief_v1';
const SEVEN_DAYS_MS = 7 * 24 * 3600 * 1000;

export const RADAR_SUBJECT_CATEGORIES = [
  'AI Models & Launches',
  'AI Agents & Workflows',
  'Infra, GPUs & Hardware',
  'Data & Software Engineering',
  'Startups, Funding & Business',
  'Research & Papers',
  'Open Source & DevTools',
];

const SUBJECT_RULES = [
  {
    category: 'Research & Papers',
    keywords: [
      'arxiv',
      'paper',
      'preprint',
      'benchmark',
      'ablation',
      'eval',
      'theorem',
      'study',
      'researchers',
      'cs.ai',
      'cs.lg',
      'cs.cl',
    ],
  },
  {
    category: 'AI Agents & Workflows',
    keywords: [
      'agent',
      'agentic',
      'multi-agent',
      'workflow',
      'mcp',
      'tool use',
      'copilot',
      'autonomous',
      'orchestration',
      'rag',
    ],
  },
  {
    category: 'Infra, GPUs & Hardware',
    keywords: [
      'gpu',
      'tpu',
      'nvidia',
      'amd',
      'intel',
      'semiconductor',
      'chip',
      'tsmc',
      'datacenter',
      'data center',
      'cluster',
      'inference',
      'cuda',
      'vllm',
      'hbm',
      'cloud',
      'aws',
      'kubernetes',
    ],
  },
  {
    category: 'Startups, Funding & Business',
    keywords: [
      'startup',
      'raised',
      'funding',
      'series a',
      'series b',
      'series c',
      'seed round',
      'venture capital',
      'valuation',
      'acquisition',
      'acquire',
      'merger',
      'ipo',
      'revenue',
      'enterprise',
      'saas',
      'earnings',
      'market',
    ],
  },
  {
    category: 'Open Source & DevTools',
    keywords: [
      'open source',
      'open-source',
      'open weights',
      'github',
      'hugging face',
      'cli',
      'sdk',
      'devtools',
      'ide',
      'apache 2.0',
      'mit license',
      'ollama',
      'llama.cpp',
    ],
  },
  {
    category: 'Data & Software Engineering',
    keywords: [
      'data engineering',
      'software engineering',
      'pipeline',
      'etl',
      'sql',
      'database',
      'postgres',
      'kafka',
      'spark',
      'typescript',
      'python',
      'rust',
      'react',
      'devops',
      'cybersecurity',
      'compiler',
      'system design',
    ],
  },
  {
    category: 'AI Models & Launches',
    keywords: [
      'gpt',
      'claude',
      'gemini',
      'llama',
      'mistral',
      'qwen',
      'deepseek',
      'llm',
      'large language model',
      'foundation model',
      'multimodal',
      'reasoning model',
      'launches',
      'announced',
      'released',
      'unveils',
      'openai',
      'anthropic',
      'deepmind',
    ],
  },
];

export function classifyArticleSubject(article) {
  if (
    article?.sourceType === 'Research Preprint' ||
    article?.discoverySource === 'arxiv' ||
    String(article?.url || '').includes('arxiv.org')
  ) {
    return 'Research & Papers';
  }

  const text = ` ${article?.title || ''} ${article?.description || ''} ${
    article?.excerpt || ''
  } ${article?.abstract || ''} ${(article?.categories || []).join(' ')} `.toLowerCase();

  let bestCategory = 'AI Models & Launches';
  let bestScore = 0;

  for (const rule of SUBJECT_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
    }
  }

  return bestCategory;
}

export function groupArticlesBySubject(articles = []) {
  const groups = Object.fromEntries(
    RADAR_SUBJECT_CATEGORIES.map((cat) => [cat, []])
  );

  for (const art of articles) {
    if (!art?.url || !art?.title) continue;
    const cat = classifyArticleSubject(art);
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push({
      ...art,
      subjectCategory: cat,
    });
  }

  return groups;
}

export function mergeRadarArticles(intelData = {}, discoveryArticles = []) {
  const seenUrls = new Set();
  const merged = [];

  const pushItem = (item) => {
    const url = (item?.url || '').trim();
    if (!url || !item?.title || seenUrls.has(url)) return;
    seenUrls.add(url);
    const ts =
      typeof item.timestamp === 'number'
        ? item.timestamp
        : Date.parse(item.publishedAt || item.collectedAt || '') || Date.now();
    merged.push({
      id: item.id || url,
      title: item.title,
      url,
      publisher: item.publisher || item.source || 'Source',
      source: item.source || item.publisher || 'Source',
      description: item.description || item.excerpt || item.abstract || '',
      publishedAt: item.publishedAt || new Date(ts).toISOString(),
      timestamp: ts,
      author: item.author || null,
      thumbnailUrl: item.thumbnailUrl || null,
      sourceType: item.sourceType || null,
      scores: item.scores || null,
      categories: item.categories || [],
      discoverySource: item.discoverySource || null,
    });
  };

  for (const a of discoveryArticles || []) pushItem(a);
  for (const a of intelData.aiLabs || []) pushItem(a);
  for (const p of intelData.researchPapers || []) {
    pushItem({ ...p, sourceType: 'Research Preprint' });
  }
  for (const s of intelData.builderSocials || []) pushItem(s);

  return merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export function filterLast7DaysArticles(articles = [], nowMs = Date.now()) {
  const cutoff = nowMs - SEVEN_DAYS_MS;
  return articles.filter((a) => {
    const ts =
      typeof a.timestamp === 'number'
        ? a.timestamp
        : Date.parse(a.publishedAt || '');
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export function formatLast7DaysRangeLabel(nowMs = Date.now()) {
  const end = new Date(nowMs);
  const start = new Date(nowMs - SEVEN_DAYS_MS);
  const fmt = (d) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function buildLocalWeeklySummary(weekArticles = []) {
  const groups = groupArticlesBySubject(weekArticles);
  const rankedCategories = Object.entries(groups)
    .map(([category, items]) => ({ category, count: items.length }))
    .sort((a, b) => b.count - a.count);

  const topCat = rankedCategories[0];
  const secondCat = rankedCategories[1];

  const topHeadlines = weekArticles
    .slice(0, 3)
    .map((a) => a.title)
    .join(' · ');

  return {
    generatedAt: new Date().toISOString(),
    mode: 'free',
    biggestWeeklyShifts:
      weekArticles.length > 0
        ? `Tracked ${weekArticles.length} signals over the last 7 days. Key headlines: ${topHeadlines}`
        : 'Sync feeds or Discovery sources to populate the last 7 days of shifts.',
    mostActiveCategories:
      topCat && topCat.count > 0
        ? `${topCat.category} led with ${topCat.count} articles${
            secondCat && secondCat.count > 0
              ? `, followed by ${secondCat.category} (${secondCat.count})`
              : ''
          }.`
        : 'No active categories recorded in the last 7 days yet.',
    weeklyBuilderTakeaway:
      topCat && topCat.count > 0
        ? `Focus this week on ${topCat.category}: review the top clustered stories below and open them in the In-App Reader to extract concrete implementation takeaways.`
        : 'Run a fresh sync to generate your weekly builder takeaway.',
    categoryChartData: rankedCategories
      .filter((c) => c.count > 0)
      .map((c) => ({ keyword: c.category, mentions: c.count })),
  };
}

export function loadCachedWeeklyBrief() {
  try {
    const raw = localStorage.getItem(WEEKLY_BRIEF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const ageMs = Date.now() - Date.parse(parsed.generatedAt || 0);
    if (Number.isNaN(ageMs) || ageMs > 24 * 3600 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function generateWeeklyAiBrief(weekArticles = [], settings) {
  const local = buildLocalWeeklySummary(weekArticles);
  if (!settings || settings.aiProvider === 'free' || weekArticles.length === 0) {
    localStorage.setItem(WEEKLY_BRIEF_CACHE_KEY, JSON.stringify(local));
    return local;
  }

  const digestText = weekArticles
    .slice(0, 20)
    .map((a) => `${a.title} (${a.publisher})`)
    .join('. ');

  const summary = await generateEasySummary(
    {
      id: `weekly-brief-${new Date().toISOString().slice(0, 10)}`,
      url: 'https://ai-intel-radar.local/weekly-brief',
      title: 'Past 7 Days AI & Tech Intelligence Digest',
      excerpt: digestText,
    },
    settings
  );

  const brief = {
    ...local,
    mode: summary?.mode || settings.aiProvider,
    biggestWeeklyShifts: summary?.simpleTakeaway || local.biggestWeeklyShifts,
    weeklyBuilderTakeaway:
      summary?.whyItMatters ||
      (summary?.keyPoints || []).join(' ') ||
      local.weeklyBuilderTakeaway,
    factScore: summary?.factScore,
    factBreakdown: summary?.factBreakdown,
  };

  try {
    localStorage.setItem(WEEKLY_BRIEF_CACHE_KEY, JSON.stringify(brief));
  } catch {
    // Ignore storage quota issues
  }
  return brief;
}
