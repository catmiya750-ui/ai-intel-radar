import {
  normalizeArxivAtomXml,
  normalizeCoreWork,
  normalizeDoajArticle,
  normalizeEuropePmcResult,
  normalizeGithubRepo,
  normalizeOpenAlexWork,
  normalizeOpenLibraryDoc,
  normalizeSemanticScholarPaper,
  normalizeZenodoRecord,
} from '../../src/lib/research/normalize.js';
import { dedupeResearchItems } from '../../src/lib/research/dedupe.js';
import { rankResearchItems } from '../../src/lib/research/rank.js';

const SOURCE_TIMEOUT_MS = 6000;
const USER_AGENT = 'Nous-Research-Reader/1.0 (mailto:nous-research@users.noreply.github.com)';

const VALID_SOURCES = [
  'openalex',
  'arxiv',
  'semanticscholar',
  'europepmc',
  'doaj',
  'core',
  'openlibrary',
  'zenodo',
  'github',
];

async function fetchWithTimeout(url, options = {}, timeoutMs = SOURCE_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, application/atom+xml, text/xml;q=0.9, */*;q=0.8',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(id);
  }
}

function selectSourcesForQuery(type, sourceFilter, env) {
  if (sourceFilter !== 'all') {
    return VALID_SOURCES.includes(sourceFilter) ? [sourceFilter] : ['openalex'];
  }
  if (type === 'book') return ['openlibrary'];
  if (type === 'thesis') return env?.CORE_API_KEY ? ['core', 'openalex'] : ['openalex'];
  if (type === 'dataset') return ['zenodo', 'openalex'];
  if (type === 'code') return ['github', 'zenodo'];
  if (type === 'preprint') return ['arxiv', 'semanticscholar'];
  if (type === 'paper') return ['openalex', 'semanticscholar', 'europepmc', 'doaj'];
  return ['openalex', 'arxiv', 'semanticscholar', 'europepmc', 'doaj'];
}

export async function handleResearchSearch(request, corsHeaders = {}, env = {}) {
  const reqUrl = new URL(request.url);
  const q = (reqUrl.searchParams.get('q') || '').trim();
  if (q.length < 2 || q.length > 200) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Query parameter "q" must be 2-200 characters.' }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }

  const type = (reqUrl.searchParams.get('type') || 'all').toLowerCase();
  const year = reqUrl.searchParams.get('year') ? Number(reqUrl.searchParams.get('year')) : null;
  const oaOnly = reqUrl.searchParams.get('oa') === 'true';
  const sourceFilter = (reqUrl.searchParams.get('source') || 'all').toLowerCase();
  const page = Math.max(1, Number(reqUrl.searchParams.get('page')) || 1);

  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(reqUrl.toString(), { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey).catch(() => null);
    if (hit) {
      const body = await hit.text();
      const parsed = JSON.parse(body);
      return new Response(JSON.stringify({ ...parsed, cached: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }
  }

  const activeSources = selectSourcesForQuery(type, sourceFilter, env);

  const tasks = activeSources.map(async (src) => {
    if (src === 'openalex') {
      const filters = [];
      if (oaOnly) filters.push('is_oa:true');
      if (year && Number.isFinite(year)) filters.push(`publication_year:${year}`);
      const filterParam = filters.length > 0 ? `&filter=${encodeURIComponent(filters.join(','))}` : '';
      const oaUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
        q
      )}&per-page=15&page=${page}${filterParam}&mailto=nous-research@users.noreply.github.com`;
      const res = await fetchWithTimeout(oaUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { source: 'openalex', items: (data.results || []).map(normalizeOpenAlexWork) };
    }

    if (src === 'arxiv') {
      const start = (page - 1) * 15;
      const arxivUrl = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
        q
      )}&start=${start}&max_results=15`;
      const res = await fetchWithTimeout(arxivUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      return { source: 'arxiv', items: normalizeArxivAtomXml(xml) };
    }

    if (src === 'semanticscholar') {
      const offset = (page - 1) * 15;
      const s2Url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(
        q
      )}&limit=15&offset=${offset}&fields=title,authors,year,abstract,externalIds,openAccessPdf,citationCount,venue`;
      let res = await fetchWithTimeout(s2Url);
      if (res.status === 429 || res.status === 503) {
        await new Promise((r) => setTimeout(r, 600));
        res = await fetchWithTimeout(s2Url);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        source: 'semanticscholar',
        items: (data.data || []).map(normalizeSemanticScholarPaper),
      };
    }

    if (src === 'europepmc') {
      const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
        q
      )}&format=json&resultType=core&pageSize=12&page=${page}`;
      const res = await fetchWithTimeout(epmcUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        source: 'europepmc',
        items: (data?.resultList?.result || []).map(normalizeEuropePmcResult),
      };
    }

    if (src === 'doaj') {
      const doajUrl = `https://doaj.org/api/search/articles/${encodeURIComponent(
        q
      )}?pageSize=12&page=${page}`;
      const res = await fetchWithTimeout(doajUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { source: 'doaj', items: (data.results || []).map(normalizeDoajArticle) };
    }

    if (src === 'core') {
      if (!env?.CORE_API_KEY) {
        throw new Error('CORE_API_KEY not configured');
      }
      const coreUrl = `https://api.core.ac.uk/v3/search/works?q=${encodeURIComponent(
        q
      )}&limit=12`;
      const res = await fetchWithTimeout(coreUrl, {
        headers: { Authorization: `Bearer ${env.CORE_API_KEY}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { source: 'core', items: (data.results || []).map(normalizeCoreWork) };
    }

    if (src === 'openlibrary') {
      const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(
        q
      )}&limit=10&has_fulltext=true`;
      const res = await fetchWithTimeout(olUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { source: 'openlibrary', items: (data.docs || []).map(normalizeOpenLibraryDoc) };
    }

    if (src === 'zenodo') {
      const zenUrl = `https://zenodo.org/api/records?q=${encodeURIComponent(
        q
      )}&size=10&page=${page}`;
      const res = await fetchWithTimeout(zenUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        source: 'zenodo',
        items: (data?.hits?.hits || []).map(normalizeZenodoRecord),
      };
    }

    if (src === 'github') {
      const ghUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(
        q
      )}&per_page=10&page=${page}`;
      const res = await fetchWithTimeout(ghUrl, {
        headers: { 'User-Agent': 'Nous-Research-Reader' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { source: 'github', items: (data.items || []).map(normalizeGithubRepo) };
    }

    return { source: src, items: [] };
  });

  const settled = await Promise.allSettled(tasks);
  const collected = [];
  const sourcesFailed = [];

  settled.forEach((outcome, idx) => {
    const srcName = activeSources[idx];
    if (outcome.status === 'fulfilled') {
      collected.push(...(outcome.value?.items || []));
    } else {
      sourcesFailed.push(srcName);
    }
  });

  let merged = dedupeResearchItems(collected);
  if (type !== 'all') {
    merged = merged.filter((item) => item.type === type);
  }
  if (year && Number.isFinite(year)) {
    merged = merged.filter((item) => !item.year || item.year >= year);
  }
  if (oaOnly) {
    merged = merged.filter((item) => item.isOpenAccess && item.fullTextUrl);
  }

  const ranked = rankResearchItems(merged, q);
  const payload = {
    ok: true,
    results: ranked,
    total: ranked.length,
    sourcesFailed,
    cached: false,
  };

  if (cache && ranked.length > 0) {
    const cacheRes = new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    });
    await cache.put(cacheKey, cacheRes).catch(() => {});
  }

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}
