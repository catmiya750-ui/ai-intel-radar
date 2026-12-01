const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'source',
  'si',
  'igshid',
  's',
]);

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'for',
  'with',
  'by',
  'is',
  'are',
  'was',
  'were',
  'at',
  'from',
  'as',
  'that',
  'this',
  'it',
  'its',
  'into',
  'over',
  'new',
  'how',
  'why',
  'what',
]);

const CLUSTER_WINDOW_MS = 48 * 3600 * 1000;
const SIMILARITY_THRESHOLD = 0.78;

export function normalizeCanonicalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      parsed.protocol = 'https:';
    }
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    parsed.hash = '';

    const keptParams = [];
    for (const [key, value] of parsed.searchParams.entries()) {
      const lowerKey = key.toLowerCase();
      if (lowerKey.startsWith('utm_') || TRACKING_PARAMS.has(lowerKey)) {
        continue;
      }
      keptParams.push([key, value]);
    }
    keptParams.sort((a, b) => a[0].localeCompare(b[0]));
    parsed.search = '';
    for (const [k, v] of keptParams) {
      parsed.searchParams.append(k, v);
    }

    let str = parsed.toString();
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
      str = parsed.toString();
    }
    return str;
  } catch {
    return rawUrl.trim();
  }
}

export function normalizeTitle(title = '') {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeTitle(title = '') {
  const norm = normalizeTitle(title);
  if (!norm) return [];
  const tokens = norm.split(' ').filter((t) => t.length > 1 && !STOP_WORDS.has(t));
  return tokens.length > 0 ? tokens : norm.split(' ').filter(Boolean);
}

export function computeTitleSimilarity(titleA, titleB) {
  const normA = normalizeTitle(titleA);
  const normB = normalizeTitle(titleB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const setA = new Set(tokenizeTitle(titleA));
  const setB = new Set(tokenizeTitle(titleB));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const dice = (2 * intersection) / (setA.size + setB.size);
  return Math.max(jaccard, dice);
}

function mergeArticlePair(primary, duplicate) {
  return {
    ...primary,
    description: primary.description || duplicate.description || null,
    author: primary.author || duplicate.author || null,
    thumbnailUrl: primary.thumbnailUrl || duplicate.thumbnailUrl || null,
    popularity: {
      score: primary.popularity?.score ?? duplicate.popularity?.score ?? null,
      comments: primary.popularity?.comments ?? duplicate.popularity?.comments ?? null,
      reactions:
        primary.popularity?.reactions ?? duplicate.popularity?.reactions ?? null,
    },
    keywords: Array.from(
      new Set([...(primary.keywords || []), ...(duplicate.keywords || [])])
    ),
    relatedArticleIds: Array.from(
      new Set([
        ...(primary.relatedArticleIds || []),
        ...(duplicate.relatedArticleIds || []),
      ])
    ),
  };
}

export function deduplicateAndClusterArticles(
  incomingArticles = [],
  existingArticles = []
) {
  const byCanonicalUrl = new Map();

  for (const existing of existingArticles) {
    const canon = normalizeCanonicalUrl(existing.canonicalUrl || existing.url);
    if (!canon) continue;
    byCanonicalUrl.set(canon, {
      ...existing,
      canonicalUrl: canon,
      relatedArticleIds: [...(existing.relatedArticleIds || [])],
    });
  }

  const incomingUnique = [];
  for (const raw of incomingArticles) {
    if (!raw?.url || !raw?.title) continue;
    const canon = normalizeCanonicalUrl(raw.canonicalUrl || raw.url);
    if (!canon) continue;

    const prepared = {
      ...raw,
      canonicalUrl: canon,
      relatedArticleIds: [...(raw.relatedArticleIds || [])],
    };

    const existing = byCanonicalUrl.get(canon);
    if (existing) {
      const merged = mergeArticlePair(existing, prepared);
      byCanonicalUrl.set(canon, merged);
    } else {
      byCanonicalUrl.set(canon, prepared);
      incomingUnique.push(prepared);
    }
  }

  const allArticles = Array.from(byCanonicalUrl.values());

  // Cluster related coverage across distinct publishers within 48h window
  for (let i = 0; i < allArticles.length; i += 1) {
    const a = allArticles[i];
    const timeA = Date.parse(a.publishedAt || a.collectedAt || 0);
    const normA = normalizeTitle(a.title);

    for (let j = i + 1; j < allArticles.length; j += 1) {
      const b = allArticles[j];
      const timeB = Date.parse(b.publishedAt || b.collectedAt || 0);
      if (
        Number.isFinite(timeA) &&
        Number.isFinite(timeB) &&
        Math.abs(timeA - timeB) > CLUSTER_WINDOW_MS
      ) {
        continue;
      }

      const exactTitleMatch = normA && normA === normalizeTitle(b.title);
      const fuzzyMatch =
        exactTitleMatch || computeTitleSimilarity(a.title, b.title) >= SIMILARITY_THRESHOLD;

      if (fuzzyMatch) {
        if (!a.relatedArticleIds.includes(b.id)) {
          a.relatedArticleIds.push(b.id);
        }
        if (!b.relatedArticleIds.includes(a.id)) {
          b.relatedArticleIds.push(a.id);
        }
      }
    }
  }

  return {
    articles: allArticles,
    newCount: incomingUnique.length,
  };
}
