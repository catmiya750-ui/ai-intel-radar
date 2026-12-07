import { extractArticleFromHtml } from './articleExtractor.js';
import { handleResearchSearch } from './research/search.js';
import { handleResearchResolve } from './research/resolve.js';
import { handleResearchFulltext } from './research/fulltext.js';

const X_ALLOWED_PREFIXES = [
  'https://api.brightdata.com/',
  'https://api.weirapp.io/',
];

const JOBS_ALLOWED_HOSTS = [
  'boards-api.greenhouse.io',
  'api.lever.co',
  'api.smartrecruiters.com',
  'api.ashbyhq.com',
];

const ARTICLES_ALLOWED_DOMAINS = [
  'hacker-news.firebaseio.com',
  'hn.algolia.com',
  'news.google.com',
  'api.gdeltproject.org',
  'dev.to',
  'export.arxiv.org',
  'openai.com',
  'blog.google',
  'deepmind.google',
  'microsoft.com',
  'aws.amazon.com',
  'blogs.nvidia.com',
  'huggingface.co',
  'github.blog',
  'techcrunch.com',
  'technologyreview.com',
  'cnbc.com',
];

export function isPrivateOrBlockedHost(hostname) {
  const host = (hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  // Block raw IPv4 private / loopback / link-local / unspecified ranges and all raw IP literals
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (parts.some((n) => Number.isNaN(n) || n > 255)) return true;
    const [a, b] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
    return true; // Reject all raw IPv4 literals for RSS/API allowlist safety
  }
  // Block raw IPv6 literals
  if (host.includes(':')) return true;
  return false;
}

function isAllowedJobsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrBlockedHost(host)) return false;
    if (JOBS_ALLOWED_HOSTS.includes(host)) return true;
    if (host.endsWith('.myworkdayjobs.com')) return true;
    return false;
  } catch {
    return false;
  }
}

export function isAllowedReaderUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrBlockedHost(host)) return false;
    return host.includes('.');
  } catch {
    return false;
  }
}

export function isAllowedArticlesUrl(rawUrl, allowCustomRss = false, method = 'GET') {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrBlockedHost(host)) return false;

    if (
      host === 'www.bing.com' &&
      parsed.pathname === '/news/search' &&
      parsed.searchParams.get('format') === 'rss'
    ) {
      return true;
    }

    const inStaticAllowlist = ARTICLES_ALLOWED_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
    if (inStaticAllowlist) return true;

    if (allowCustomRss && String(method || 'GET').toUpperCase() === 'GET') {
      return host.includes('.');
    }
    return false;
  } catch {
    return false;
  }
}

export function buildCorsHeaders(request, methods = 'POST, OPTIONS') {
  const headers = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, If-None-Match, If-Modified-Since',
    'Access-Control-Expose-Headers': 'ETag, Last-Modified',
    Vary: 'Origin',
  };
  const origin = request?.headers?.get?.('Origin');
  if (origin && isAllowedOrigin(request)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

const MAX_BODY_BYTES = 32 * 1024; // 32KB payload limit
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_STORE = new Map();

export function isAllowedOrigin(request) {
  const origin = request.headers.get('Origin');
  if (origin) {
    try {
      const originHost = new URL(origin).hostname.toLowerCase();
      const workerHost = new URL(request.url).hostname.toLowerCase();
      if (
        originHost === workerHost ||
        originHost === 'localhost' ||
        originHost === '127.0.0.1'
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  const secFetchSite = (request.headers.get('Sec-Fetch-Site') || '').toLowerCase();
  if (secFetchSite === 'cross-site') return false;
  return true;
}

export function checkRateLimit(
  ip,
  bucketKey,
  maxRequests,
  nowMs = Date.now(),
  windowMs = RATE_LIMIT_WINDOW_MS
) {
  const key = `${bucketKey}:${ip || 'unknown'}`;
  const cutoff = nowMs - windowMs;
  const prev = RATE_LIMIT_STORE.get(key) || [];
  const active = prev.filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    RATE_LIMIT_STORE.set(key, active);
    return { allowed: false };
  }

  active.push(nowMs);
  if (RATE_LIMIT_STORE.size > 5000) {
    const oldestKey = RATE_LIMIT_STORE.keys().next().value;
    if (oldestKey) RATE_LIMIT_STORE.delete(oldestKey);
  }
  RATE_LIMIT_STORE.set(key, active);
  return { allowed: true };
}

export function resetRateLimitStore() {
  RATE_LIMIT_STORE.clear();
}

async function readJsonWithSizeLimit(request, maxBytes = MAX_BODY_BYTES) {
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > maxBytes) {
    return { tooLarge: true, data: null };
  }
  const rawText = await request.text();
  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > maxBytes) {
    return { tooLarge: true, data: null };
  }
  return { tooLarge: false, data: JSON.parse(rawText) };
}

function guardProxySecurity(request, bucketKey, maxPerMinute, methods = 'POST, OPTIONS') {
  const corsHeaders = buildCorsHeaders(request, methods);
  if (!isAllowedOrigin(request)) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Forbidden: unauthorized origin',
        hint: 'Requests must originate from the same Worker host or localhost.',
      }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  if (maxPerMinute > 0) {
    const clientIp =
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      'unknown';
    const rl = checkRateLimit(clientIp, bucketKey, maxPerMinute);
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Rate limit exceeded. Try again shortly.',
          hint: 'Wait 60 seconds before retrying.',
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '60',
            ...corsHeaders,
          },
        }
      );
    }
  }

  return null;
}

async function handleProxyRequest(request, validator, { bucketKey = 'proxy', maxPerMinute = 60 } = {}) {
  const corsHeaders = buildCorsHeaders(request, 'POST, OPTIONS');
  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(request)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Forbidden: unauthorized origin', hint: 'Origin not allowed.' }),
        { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed', hint: 'Use POST.' }),
      {
        status: 405,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  const securityError = guardProxySecurity(request, bucketKey, maxPerMinute, 'POST, OPTIONS');
  if (securityError) return securityError;

  try {
    const { tooLarge, data } = await readJsonWithSizeLimit(request);
    if (tooLarge) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Payload too large (max 32KB)',
          hint: 'Reduce request body size below 32KB.',
        }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    const { targetUrl, method = 'POST', headers = {}, body } = data || {};

    if (typeof targetUrl !== 'string' || !validator(targetUrl)) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Forbidden: targetUrl is not in proxy allowlist',
          hint: 'Only approved HTTPS endpoints are allowed.',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const effectiveMethod = method || 'POST';
    const upstreamRes = await fetch(targetUrl, {
      method: effectiveMethod,
      headers,
      body:
        body !== undefined && effectiveMethod !== 'GET'
          ? typeof body === 'string'
            ? body
            : JSON.stringify(body)
          : undefined,
    });

    const responseHeaders = new Headers(corsHeaders);
    const contentType =
      upstreamRes.headers.get('content-type') || 'application/json';
    responseHeaders.set('Content-Type', contentType);

    const creditsCharged = upstreamRes.headers.get('x-credits-charged');
    if (creditsCharged) {
      responseHeaders.set('x-credits-charged', creditsCharged);
    }

    const responseText = await upstreamRes.text();
    return new Response(responseText, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err?.message || 'Proxy request failed',
        hint: 'Upstream service may be temporarily unavailable.',
      }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
}

async function handleArticlesProxyRequest(request) {
  const corsHeaders = buildCorsHeaders(request, 'POST, OPTIONS');
  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(request)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Forbidden: unauthorized origin', hint: 'Origin not allowed.' }),
        { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed', hint: 'Use POST.' }),
      {
        status: 405,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  const securityError = guardProxySecurity(request, 'articles-proxy', 60, 'POST, OPTIONS');
  if (securityError) return securityError;

  try {
    const { tooLarge, data } = await readJsonWithSizeLimit(request);
    if (tooLarge) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Payload too large (max 32KB)',
          hint: 'Reduce request body size below 32KB.',
        }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    const {
      targetUrl,
      method = 'GET',
      headers = {},
      allowCustomRss = false,
    } = data || {};

    const effectiveMethod = String(method || 'GET').toUpperCase();
    if (
      typeof targetUrl !== 'string' ||
      !isAllowedArticlesUrl(targetUrl, Boolean(allowCustomRss), effectiveMethod)
    ) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Forbidden: targetUrl is blocked or not in articles allowlist',
          hint: 'Only public HTTPS article feeds are permitted.',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const parsedTarget = new URL(targetUrl);
    const targetHost = parsedTarget.hostname.toLowerCase();
    const isNewsRssHost =
      targetHost === 'news.google.com' || targetHost === 'www.bing.com';

    const forwardHeaders = new Headers();
    const safeHeaders = headers && typeof headers === 'object' ? headers : {};
    for (const [key, val] of Object.entries(safeHeaders)) {
      if (typeof val !== 'string') continue;
      const lower = key.toLowerCase();
      if (
        ['accept', 'user-agent', 'accept-language', 'if-none-match', 'if-modified-since'].includes(
          lower
        )
      ) {
        forwardHeaders.set(key, val);
      }
    }
    if (isNewsRssHost) {
      forwardHeaders.set(
        'User-Agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      );
      forwardHeaders.set(
        'Accept',
        'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
      );
      forwardHeaders.set('Accept-Language', 'en-US,en;q=0.9');
    } else if (!forwardHeaders.has('User-Agent')) {
      forwardHeaders.set(
        'User-Agent',
        'AI-Tech-Intel-Radar/1.0 (+https://ai-intel-radar.catmiya750.workers.dev)'
      );
    }

    const timeoutMs = targetHost === 'api.gdeltproject.org' ? 18000 : 8000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let upstreamRes;
    try {
      upstreamRes = await fetch(targetUrl, {
        method: effectiveMethod === 'HEAD' ? 'HEAD' : 'GET',
        redirect: 'follow',
        headers: forwardHeaders,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    const responseHeaders = new Headers(corsHeaders);
    const etag = upstreamRes.headers.get('etag');
    if (etag) responseHeaders.set('ETag', etag);

    const lastModified = upstreamRes.headers.get('last-modified');
    if (lastModified) responseHeaders.set('Last-Modified', lastModified);

    if (upstreamRes.status === 304) {
      return new Response(null, { status: 304, headers: responseHeaders });
    }

    if (!upstreamRes.ok) {
      responseHeaders.set('Content-Type', 'application/json');
      return new Response(
        JSON.stringify({
          ok: false,
          status: upstreamRes.status,
          statusText: upstreamRes.statusText || 'Upstream error',
        }),
        {
          status: upstreamRes.status,
          headers: responseHeaders,
        }
      );
    }

    const contentType =
      upstreamRes.headers.get('content-type') || 'application/octet-stream';
    responseHeaders.set('Content-Type', contentType);

    const responseText = await upstreamRes.text();
    return new Response(responseText, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return new Response(
      JSON.stringify({
        ok: false,
        error: isTimeout
          ? 'Upstream article source timed out after 8s'
          : err?.message || 'Articles proxy request failed',
        hint: 'Check upstream feed availability and try again.',
      }),
      {
        status: isTimeout ? 504 : 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
}

async function handleArticleReaderRequest(request) {
  const corsHeaders = buildCorsHeaders(request, 'POST, OPTIONS');
  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(request)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Forbidden: unauthorized origin', hint: 'Origin not allowed.' }),
        { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed', reason: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const securityError = guardProxySecurity(request, 'article-reader', 30, 'POST, OPTIONS');
  if (securityError) return securityError;

  try {
    const { tooLarge, data } = await readJsonWithSizeLimit(request);
    if (tooLarge) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Payload too large (max 32KB)', hint: 'Reduce request size.' }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    const { url: targetUrl } = data || {};
    if (typeof targetUrl !== 'string' || !isAllowedReaderUrl(targetUrl)) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Forbidden: URL must be a public https:// address',
          reason: 'Forbidden: URL must be a public https:// address',
          hint: 'Private, loopback, and non-HTTPS URLs are blocked.',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    let upstreamRes;
    try {
      upstreamRes = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!upstreamRes.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          reason: `Publisher returned HTTP ${upstreamRes.status}`,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const html = await upstreamRes.text();
    const extracted = extractArticleFromHtml(html, upstreamRes.url || targetUrl);

    return new Response(JSON.stringify(extracted), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        reason:
          err?.name === 'AbortError'
            ? 'Article fetch timed out after 8s'
            : err?.message || 'Failed to extract article',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
}

async function handleResearchRoute(request, pathname, env) {
  const corsHeaders = buildCorsHeaders(request, 'GET, OPTIONS');
  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(request)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Forbidden: unauthorized origin', hint: 'Origin not allowed.' }),
        { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'GET') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed', hint: 'Use GET.' }),
      {
        status: 405,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  const securityError = guardProxySecurity(request, 'research', 60, 'GET, OPTIONS');
  if (securityError) return securityError;

  if (pathname === '/api/research/search') {
    return handleResearchSearch(request, corsHeaders, env);
  }
  if (pathname === '/api/research/resolve') {
    return handleResearchResolve(request, corsHeaders);
  }
  if (pathname === '/api/research/fulltext') {
    return handleResearchFulltext(request, {
      corsHeaders,
      isPrivateHostFn: isPrivateOrBlockedHost,
    });
  }
  return new Response(
    JSON.stringify({ ok: false, error: 'Not found', hint: 'Unknown research endpoint.' }),
    {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/research/')) {
      return handleResearchRoute(request, url.pathname, env);
    }

    if (url.pathname === '/api/x-proxy') {
      return handleProxyRequest(
        request,
        (targetUrl) => X_ALLOWED_PREFIXES.some((prefix) => targetUrl.startsWith(prefix)),
        { bucketKey: 'x-proxy', maxPerMinute: 60 }
      );
    }

    if (url.pathname === '/api/jobs-proxy') {
      return handleProxyRequest(request, isAllowedJobsUrl, {
        bucketKey: 'jobs-proxy',
        maxPerMinute: 60,
      });
    }

    if (url.pathname === '/api/articles-proxy') {
      return handleArticlesProxyRequest(request);
    }

    if (url.pathname === '/api/article-reader') {
      return handleArticleReaderRequest(request);
    }

    return env.ASSETS.fetch(request);
  },
};
