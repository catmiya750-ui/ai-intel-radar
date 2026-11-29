import { verifyAiSummary } from './factVerifier';

export const RADAR_REPORT_CACHE_KEY = 'ai_tech_intel_radar_report_v1';

export const STRICT_FACTUAL_CONTRACT =
  "STRICT FACTUAL CONTRACT: Use ONLY the supplied source text. Do NOT invent numbers, dates, funding amounts, quotes, or claims from memory. If a detail is missing, write 'Not stated in source'. For every summary or claim, return a JSON object containing: { summary, citedSpans: ['exact short quote copied verbatim from source'], sourceUrl }.";

const TRACKED_KEYWORDS = [
  { label: 'Agents', patterns: [/\bagent(s|ic)?\b/i, /\bmulti-agent\b/i, /\btool use\b/i] },
  { label: 'Evals', patterns: [/\beval(s|uation)?\b/i, /\bbenchmark(s|ing)?\b/i] },
  { label: 'RAG', patterns: [/\brag\b/i, /\bretrieval[- ]augmented\b/i, /\bvector\b/i] },
  { label: 'Inference', patterns: [/\binference\b/i, /\bserving\b/i, /\bvllm\b/i, /\bquantiz/i, /\bthroughput\b/i] },
  { label: 'Fine-tuning', patterns: [/\bfine[- ]?tun(e|ing)\b/i, /\blora\b/i, /\bpost[- ]training\b/i, /\brlhf\b/i] },
  { label: 'Reasoning', patterns: [/\breasoning\b/i, /\bchain[- ]of[- ]thought\b/i, /\btest[- ]time\b/i] },
  { label: 'Robotics', patterns: [/\brobot(ics|s)?\b/i, /\bembodied\b/i, /\bvla\b/i] },
  { label: 'Rust', patterns: [/\brust\b/i, /\bcargo\b/i] },
  { label: 'MCP', patterns: [/\bmcp\b/i, /\bmodel context protocol\b/i] },
  { label: 'Multimodal', patterns: [/\bmultimodal\b/i, /\bvision[- ]language\b/i, /\bvideo generation\b/i] },
  { label: 'Open-Weights', patterns: [/\bopen[- ]weights?\b/i, /\bopen[- ]source\b/i, /\bhugging face\b/i] },
  { label: 'CUDA / GPU', patterns: [/\bcuda\b/i, /\bgpu(s)?\b/i, /\bblackwell\b/i, /\bnvidia\b/i, /\btriton\b/i] },
];

export function getActiveModeLabel(settings) {
  if (!settings || settings.aiProvider === 'free') {
    return 'Free Local Mode';
  }
  if (settings.aiProvider === 'google') {
    const model = settings.google?.model || 'gemini-3.8-flash';
    if (model === 'gemini-3.8-flash') return 'Gemini 3.8 Flash';
    if (model === 'gemini-3.5-flash-lite') return 'Gemini 3.5 Flash-Lite';
    return model;
  }
  if (settings.aiProvider === 'groq') {
    return `Groq · ${settings.groq?.model || 'llama-3.3-70b'}`;
  }
  if (settings.aiProvider === 'openrouter') {
    const model = settings.openrouter?.model || ':free';
    const shortName = model.split('/').pop()?.replace(':free', '') || model;
    return `OpenRouter · ${shortName}`;
  }
  return 'Free Local Mode';
}

export function loadCachedRadarReport() {
  try {
    const raw = localStorage.getItem(RADAR_REPORT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCachedRadarReport(report) {
  try {
    localStorage.setItem(RADAR_REPORT_CACHE_KEY, JSON.stringify(report));
  } catch {
    // Ignore storage quota issues
  }
}

function combineAllItems(intelData) {
  const labs = (intelData?.aiLabs || []).map((item) => ({
    ...item,
    kind: 'Lab / News',
    textBlob: `${item.title || ''} ${item.excerpt || ''}`,
  }));
  const socials = (intelData?.builderSocials || []).map((item) => ({
    ...item,
    kind: item.source === 'Hacker News' ? 'Hacker News' : 'Builder',
    textBlob: `${item.title || ''} ${item.excerpt || ''}`,
  }));
  const papers = (intelData?.researchPapers || []).map((paper) => ({
    ...paper,
    kind: 'Research',
    textBlob: `${paper.title || ''} ${paper.abstract || ''}`,
  }));
  return [...labs, ...socials, ...papers];
}

export function extractTrendingStats(intelData) {
  const allItems = combineAllItems(intelData);

  const keywordCounts = TRACKED_KEYWORDS.map((kw) => {
    let mentions = 0;
    for (const item of allItems) {
      if (kw.patterns.some((re) => re.test(item.textBlob))) {
        mentions += 1;
      }
    }
    return { keyword: kw.label, mentions };
  })
    .filter((k) => k.mentions > 0)
    .sort((a, b) => b.mentions - a.mentions);

  const topTrendingTopic =
    keywordCounts[0]?.keyword || 'AI Engineering';

  // Score stories by keyword relevance + community traction + recency
  const now = Date.now();
  const scoredStories = allItems
    .map((item) => {
      let keywordHits = 0;
      for (const kw of TRACKED_KEYWORDS) {
        if (kw.patterns.some((re) => re.test(item.textBlob))) {
          keywordHits += 1;
        }
      }
      const communityScore =
        (item.points ? Math.min(item.points / 15, 10) : 0) +
        (item.upvotes ? Math.min(item.upvotes / 5, 10) : 0);
      const ageHours = item.timestamp
        ? Math.max(0, (now - item.timestamp) / 36e5)
        : 72;
      const recencyScore = Math.max(0, 6 - ageHours / 12);
      const score = keywordHits * 3 + communityScore + recencyScore;

      return {
        id: item.id,
        title: item.title,
        url: item.url,
        source: item.source,
        kind: item.kind,
        publishedAt: item.publishedAt,
        timestamp: item.timestamp,
        score: Math.round(score * 10) / 10,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    keywordCounts: keywordCounts.slice(0, 8),
    topTrendingTopic,
    topStories: scoredStories,
  };
}

export function runLocalAnalysis(intelData, settings) {
  const { keywordCounts, topTrendingTopic, topStories } =
    extractTrendingStats(intelData);
  const totalCount =
    (intelData?.aiLabs?.length || 0) +
    (intelData?.builderSocials?.length || 0) +
    (intelData?.researchPapers?.length || 0);

  const top3 = keywordCounts.slice(0, 3).map((k) => `${k.keyword} (${k.mentions})`);
  const leadHeadline = topStories[0]?.title || 'Latest frontier AI releases';
  const secondHeadline = topStories[1]?.title || 'New open-weights and tooling benchmarks';

  const realShiftVsHype =
    totalCount === 0
      ? 'No live articles cached yet. Click "Refresh Data" in the top bar to pull RSS, arXiv, and Hacker News feeds.'
      : `Across ${totalCount} tracked signals, concrete engineering momentum centers on ${
          top3.join(', ') || 'core AI tooling'
        }. Signal leaders like "${leadHeadline}" and "${secondHeadline}" point to practical workflow execution rather than pure model-size hype.`;

  const skillsStackRising =
    keywordCounts.length > 0
      ? `Rising stack signals: ${keywordCounts
          .slice(0, 5)
          .map((k) => `${k.keyword} (${k.mentions} mentions)`)
          .join(' · ')}. Engineers pairing ${topTrendingTopic} with production evaluation and low-latency serving are seeing the strongest demand.`
      : 'Agents, Evals, Inference optimization, and TypeScript/Python orchestration remain the highest-leverage skills.';

  const actionableTakeaway =
    topTrendingTopic === 'Agents' || topTrendingTopic === 'MCP'
      ? 'Build a small end-to-end tool-using agent with deterministic Evals (pass/fail assertions on real inputs) and log latency + token cost per run.'
      : topTrendingTopic === 'Inference' || topTrendingTopic === 'CUDA / GPU'
      ? 'Benchmark a quantized open-weights model locally or via vLLM/Groq and measure tokens/sec vs. accuracy on your own task.'
      : `Pick one top story around ${topTrendingTopic} from today's feed and build a 1-hour reproducible prototype or evaluation script around it.`;

  const report = {
    mode: 'free',
    modeLabel: getActiveModeLabel(settings),
    generatedAt: new Date().toISOString(),
    topTrendingTopic,
    realShiftVsHype,
    skillsStackRising,
    actionableTakeaway,
    factScores: {
      shift: { factScore: 98, factBreakdown: 'Deterministic local keyword & headline extraction', isFallback: false },
      skills: { factScore: 98, factBreakdown: 'Deterministic local mention count', isFallback: false },
      takeaway: { factScore: 95, factBreakdown: 'Rule-based recommendation from top topic', isFallback: false },
    },
    keywordCounts,
    topStories,
  };

  saveCachedRadarReport(report);
  return report;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWith429Backoff(url, options, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, options);
    if (res.status !== 429 || attempt >= maxRetries) {
      return res;
    }
    const retryAfter = Number(res.headers.get('Retry-After'));
    const delayMs =
      !Number.isNaN(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 1500 * Math.pow(2, attempt);
    attempt += 1;
    await sleep(delayMs);
  }
}

function buildBatchPrompt(intelData) {
  const combined = [
    ...(intelData?.aiLabs || []).map((i) => ({
      title: i.title,
      source: i.source,
      excerpt: i.excerpt || '',
      ts: i.timestamp || 0,
    })),
    ...(intelData?.builderSocials || []).map((i) => ({
      title: i.title,
      source: i.source,
      excerpt: i.excerpt || '',
      ts: i.timestamp || 0,
    })),
    ...(intelData?.researchPapers || []).map((p) => ({
      title: p.title,
      source: p.source,
      excerpt: (p.abstract || '').slice(0, 180),
      ts: p.timestamp || 0,
    })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 25);

  const digest = combined
    .map(
      (item, idx) =>
        `${idx + 1}. [${item.source}] ${item.title}${
          item.excerpt ? ` — ${item.excerpt.slice(0, 140)}` : ''
        }`
    )
    .join('\n');

  const rawSourceText = combined
    .map((item) => `${item.title} ${item.excerpt}`)
    .join('\n');

  const prompt = `${STRICT_FACTUAL_CONTRACT}

You are a pragmatic staff AI/software engineer writing a concise Daily Career Radar briefing.
Analyze these latest ${combined.length} headlines and excerpts:

${digest}

Return ONLY valid JSON (no markdown fences, no extra text) with this exact schema:
{
  "topTrendingTopic": "1-3 word topic name",
  "realShiftVsHype": "2-3 concise sentences separating real capability/tooling shifts from hype today.",
  "skillsStackRising": "2-3 concise sentences on frameworks, concepts, and engineering roles gaining real traction.",
  "actionableTakeaway": "1-2 concrete sentences on one specific thing to learn or build this week.",
  "citedSpans": ["exact short quote copied verbatim from source", "another exact quote"],
  "sourceUrl": "${topStoriesUrl(combined)}"
}`;

  return { prompt, rawSourceText, topSourceUrl: topStoriesUrl(combined) };
}

function topStoriesUrl(combined) {
  return combined[0]?.url || 'https://news.ycombinator.com';
}

function parseAiJsonResponse(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (
    !parsed.realShiftVsHype ||
    !parsed.skillsStackRising ||
    !parsed.actionableTakeaway
  ) {
    throw new Error('AI response missing required Career Radar fields.');
  }
  return parsed;
}

export async function generateRadarReport(intelData, settings) {
  if (!settings || settings.aiProvider === 'free') {
    return runLocalAnalysis(intelData, settings);
  }

  const totalCount =
    (intelData?.aiLabs?.length || 0) +
    (intelData?.builderSocials?.length || 0) +
    (intelData?.researchPapers?.length || 0);

  if (totalCount === 0) {
    throw new Error('No fetched articles available yet. Click "Refresh Data" first.');
  }

  const { prompt, rawSourceText, topSourceUrl } = buildBatchPrompt(intelData);
  const { keywordCounts, topTrendingTopic, topStories } =
    extractTrendingStats(intelData);
  const localFallback = runLocalAnalysis(intelData, settings);

  let rawText = '';

  if (settings.aiProvider === 'google') {
    const apiKey = settings.google?.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Google AI Studio API key is missing. Add it in Settings.');
    }
    const model = settings.google?.model?.trim() || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetchWith429Backoff(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(
        err?.error?.message || `Google AI Studio returned HTTP ${res.status}.`
      );
    }

    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (settings.aiProvider === 'groq') {
    const apiKey = settings.groq?.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Groq API key is missing. Add it in Settings.');
    }
    const model = settings.groq?.model?.trim() || 'llama-3.3-70b-versatile';
    const res = await fetchWith429Backoff(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
        }),
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Groq API returned HTTP ${res.status}.`);
    }

    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  } else if (settings.aiProvider === 'openrouter') {
    const apiKey = settings.openrouter?.apiKey?.trim();
    if (!apiKey) {
      throw new Error('OpenRouter API key is missing. Add it in Settings.');
    }
    const model =
      settings.openrouter?.model?.trim() || 'openrouter/free';
    const res = await fetchWith429Backoff(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'AI & Tech Intel Radar',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }],
        }),
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(
        err?.error?.message || `OpenRouter API returned HTTP ${res.status}.`
      );
    }

    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  const parsed = parseAiJsonResponse(rawText);
  const strictMode = Boolean(settings?.hallucinationOptimizer?.strictMode);
  const citedSpans = Array.isArray(parsed.citedSpans) ? parsed.citedSpans : [];
  const sourceUrl = parsed.sourceUrl || topSourceUrl;

  const shiftCheck = verifyAiSummary({
    summaryText: parsed.realShiftVsHype,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: localFallback.realShiftVsHype,
  });
  const skillsCheck = verifyAiSummary({
    summaryText: parsed.skillsStackRising,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: localFallback.skillsStackRising,
  });
  const takeawayCheck = verifyAiSummary({
    summaryText: parsed.actionableTakeaway,
    citedSpans,
    sourceUrl,
    rawSourceText,
    strictMode,
    fallbackText: localFallback.actionableTakeaway,
  });

  const report = {
    mode: settings.aiProvider,
    modeLabel: getActiveModeLabel(settings),
    generatedAt: new Date().toISOString(),
    topTrendingTopic: parsed.topTrendingTopic || topTrendingTopic,
    realShiftVsHype: shiftCheck.displayText,
    skillsStackRising: skillsCheck.displayText,
    actionableTakeaway: takeawayCheck.displayText,
    factScores: {
      shift: shiftCheck,
      skills: skillsCheck,
      takeaway: takeawayCheck,
    },
    keywordCounts,
    topStories,
  };

  saveCachedRadarReport(report);
  return report;
}
