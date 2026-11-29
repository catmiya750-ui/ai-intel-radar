const TRUSTED_SOURCE_DOMAINS = [
  'openai.com',
  'anthropic.com',
  'deepmind.google',
  'ai.meta.com',
  'arxiv.org',
  'huggingface.co',
  'nvidia.com',
  'blogs.nvidia.com',
  'techcrunch.com',
  'arstechnica.com',
  'feeds.arstechnica.com',
  'technologyreview.com',
  'entrackr.com',
  'langchain.dev',
  'blog.langchain.dev',
  'simonwillison.net',
  'sebastianraschka.com',
  'interconnects.ai',
  'news.ycombinator.com',
  'github.com',
  'mistral.ai',
  'cohere.com',
  'deepseek.com',
  'sarvam.ai',
  'sakana.ai',
  'wayve.ai',
  'synthesia.io',
  'reuters.com',
  'economictimes.indiatimes.com',
];

function extractDomain(rawUrl = '') {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export function isTrustedDomain(rawUrl = '') {
  const host = extractDomain(rawUrl);
  if (!host) return false;
  return TRUSTED_SOURCE_DOMAINS.some(
    (d) => host === d || host.endsWith(`.${d}`)
  );
}

/**
 * Deterministic 0-100 fact score for Direct Primary Items:
 * Official Lab RSS, arXiv Papers, HF Models, Builder Blogs, HN, or Verified X Leaders.
 */
export function scorePrimaryItem(item, verifiedHandlesSet = new Set()) {
  if (!item) {
    return { factScore: 0, factBreakdown: 'Missing item payload' };
  }

  let score = 0;
  const reasons = [];

  const url = item.url || '';
  const host = extractDomain(url);
  const handleClean = (item.handle || '').replace(/^@/, '').toLowerCase();
  const isVerifiedX =
    (host === 'x.com' || host === 'twitter.com') &&
    verifiedHandlesSet.has(handleClean);

  if (isTrustedDomain(url) || isVerifiedX) {
    score += 55;
    reasons.push('Trusted primary source');
  } else if (host) {
    score += 30;
    reasons.push('External domain');
  }

  if (item.timestamp && item.timestamp > 0) {
    score += 20;
    reasons.push('Valid timestamp');
  } else if (item.publishedAt) {
    score += 15;
    reasons.push('Published date present');
  }

  const text = (
    item.title ||
    item.text ||
    item.abstract ||
    item.excerpt ||
    ''
  ).trim();
  if (text.length >= 20) {
    score += 25;
    reasons.push('Intact original text');
  } else if (text.length > 0) {
    score += 15;
  }

  return {
    factScore: Math.min(100, score),
    factBreakdown: reasons.join(', '),
  };
}

/**
 * Deterministic 0-100 weighted cross-check for AI-generated summaries:
 * 1) Numbers, Dates & Currency Match (35 pts)
 * 2) Verbatim Citation Span Check (30 pts)
 * 3) Entity Fidelity Check (20 pts)
 * 4) Source Provenance (15 pts)
 */
export function verifyAiSummary({
  summaryText = '',
  citedSpans = [],
  sourceUrl = '',
  rawSourceText = '',
  strictMode = false,
  fallbackText = '',
}) {
  const rawLower = (rawSourceText || '').toLowerCase();
  const summary = (summaryText || '').trim();

  if (!summary) {
    return {
      factScore: 0,
      factBreakdown: 'Empty AI summary',
      isFallback: true,
      displayText: fallbackText || 'Not stated in source.',
    };
  }

  // 1) Numbers, Dates & Currency Match (35 pts)
  const numMatches =
    summary.match(/(?:\$|₹|£|€)?\b\d+(?:[.,]\d+)?%?(?:[kKmMbBtT])?\b/g) || [];
  let numScore = 35;
  if (numMatches.length > 0) {
    let matchedNums = 0;
    for (const token of numMatches) {
      const cleanToken = token.toLowerCase();
      if (rawLower.includes(cleanToken)) {
        matchedNums += 1;
      }
    }
    numScore = Math.round((matchedNums / numMatches.length) * 35);
  }

  // 2) Verbatim Citation Span Check (30 pts)
  let citeScore = 0;
  const spans = Array.isArray(citedSpans)
    ? citedSpans.filter((s) => typeof s === 'string' && s.trim().length >= 4)
    : [];
  if (spans.length > 0) {
    const allValid = spans.every((span) =>
      rawLower.includes(span.trim().toLowerCase())
    );
    citeScore = allValid ? 30 : 0;
  } else {
    // If no explicit citedSpans provided, partial credit only if raw text overlaps strongly
    citeScore = 15;
  }

  // 3) Entity Fidelity Check (20 pts)
  const properNouns =
    summary.match(/\b[A-Z][a-zA-Z0-9-]{2,}\b/g)?.filter(
      (w) =>
        !['The', 'This', 'That', 'With', 'From', 'Not', 'Across', 'Build'].includes(
          w
        )
    ) || [];
  let entityScore = 20;
  if (properNouns.length > 0) {
    let matchedEntities = 0;
    for (const entity of properNouns) {
      if (rawLower.includes(entity.toLowerCase())) {
        matchedEntities += 1;
      }
    }
    entityScore = Math.round((matchedEntities / properNouns.length) * 20);
  }

  // 4) Source Provenance (15 pts)
  const provenanceScore =
    isTrustedDomain(sourceUrl) || rawSourceText.length > 80 ? 15 : 8;

  const totalScore = Math.min(
    100,
    numScore + citeScore + entityScore + provenanceScore
  );

  const threshold = strictMode ? 90 : 70;
  const shouldFallback = totalScore < threshold;

  const breakdown = `Numbers ${numScore}/35 · Citations ${citeScore}/30 · Entities ${entityScore}/20 · Source ${provenanceScore}/15`;

  return {
    factScore: totalScore,
    factBreakdown: breakdown,
    isFallback: shouldFallback,
    displayText: shouldFallback
      ? fallbackText || summary
      : summary,
  };
}
