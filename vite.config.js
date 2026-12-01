import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import {
  isAllowedArticlesUrl,
  isAllowedReaderUrl,
} from './worker/index.js';
import { extractArticleFromHtml } from './worker/articleExtractor.js';

const ALLOWED_X_HOSTS = ['api.brightdata.com', 'api.weirapp.io'];
const ALLOWED_JOB_HOSTS = [
  'boards-api.greenhouse.io',
  'api.lever.co',
  'api.smartrecruiters.com',
  'api.ashbyhq.com',
];

function isAllowedTarget(targetUrl, allowJobs = false) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') return false;
    if (allowJobs) {
      return (
        ALLOWED_JOB_HOSTS.includes(parsed.hostname) ||
        parsed.hostname.endsWith('.myworkdayjobs.com')
      );
    }
    return ALLOWED_X_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

function attachProxyMiddleware(server, route, allowJobs) {
  server.middlewares.use(route, async (req, res) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const { targetUrl, method = 'POST', headers = {}, body } = JSON.parse(
        rawBody || '{}'
      );

      if (!isAllowedTarget(targetUrl, allowJobs)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Host not in proxy allowlist' }));
        return;
      }

      const upstreamRes = await fetch(targetUrl, {
        method,
        headers,
        body:
          body !== undefined && method !== 'GET'
            ? typeof body === 'string'
              ? body
              : JSON.stringify(body)
            : undefined,
      });

      const creditsCharged = upstreamRes.headers.get('x-credits-charged');
      if (creditsCharged) {
        res.setHeader('x-credits-charged', creditsCharged);
      }
      const contentType =
        upstreamRes.headers.get('content-type') || 'application/json';
      res.setHeader('Content-Type', contentType);
      res.statusCode = upstreamRes.status;

      const responseText = await upstreamRes.text();
      res.end(responseText);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err.message || 'Proxy request failed' }));
    }
  });
}

function attachArticlesProxyMiddleware(server) {
  server.middlewares.use('/api/articles-proxy', async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const {
        targetUrl,
        method = 'GET',
        headers = {},
        allowCustomRss = false,
      } = JSON.parse(rawBody || '{}');

      const effectiveMethod = String(method || 'GET').toUpperCase();
      if (
        typeof targetUrl !== 'string' ||
        !isAllowedArticlesUrl(targetUrl, Boolean(allowCustomRss), effectiveMethod)
      ) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: 'Forbidden: targetUrl is blocked or not in articles allowlist',
          })
        );
        return;
      }

      const targetHost = new URL(targetUrl).hostname.toLowerCase();
      const timeoutMs = targetHost === 'api.gdeltproject.org' ? 18000 : 8000;
      const reqHeaders = { ...headers };
      if (targetHost === 'news.google.com' || targetHost === 'www.bing.com') {
        reqHeaders['User-Agent'] =
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
        reqHeaders['Accept'] =
          'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8';
        reqHeaders['Accept-Language'] = 'en-US,en;q=0.9';
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      let upstreamRes;
      try {
        upstreamRes = await fetch(targetUrl, {
          method: effectiveMethod === 'HEAD' ? 'HEAD' : 'GET',
          redirect: 'follow',
          headers: reqHeaders,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const etag = upstreamRes.headers.get('etag');
      if (etag) res.setHeader('ETag', etag);
      const lastModified = upstreamRes.headers.get('last-modified');
      if (lastModified) res.setHeader('Last-Modified', lastModified);
      const contentType =
        upstreamRes.headers.get('content-type') || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.statusCode = upstreamRes.status;

      if (upstreamRes.status === 304) {
        res.end();
        return;
      }

      const responseText = await upstreamRes.text();
      res.end(responseText);
    } catch (err) {
      res.statusCode = err?.name === 'AbortError' ? 504 : 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err.message || 'Articles proxy failed' }));
    }
  });
}

function attachArticleReaderMiddleware(server) {
  server.middlewares.use('/api/article-reader', async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ ok: false, reason: 'Method not allowed' }));
      return;
    }
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const { url: targetUrl } = JSON.parse(
        Buffer.concat(chunks).toString('utf8') || '{}'
      );
      if (typeof targetUrl !== 'string' || !isAllowedReaderUrl(targetUrl)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ok: false,
            reason: 'Forbidden: URL must be a public https:// address',
          })
        );
        return;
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
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      res.setHeader('Content-Type', 'application/json');
      res.statusCode = 200;
      if (!upstreamRes.ok) {
        res.end(
          JSON.stringify({
            ok: false,
            reason: `Publisher returned HTTP ${upstreamRes.status}`,
          })
        );
        return;
      }
      const html = await upstreamRes.text();
      const extracted = extractArticleFromHtml(html, upstreamRes.url || targetUrl);
      res.end(JSON.stringify(extracted));
    } catch (err) {
      res.setHeader('Content-Type', 'application/json');
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          reason:
            err?.name === 'AbortError'
              ? 'Article fetch timed out after 8s'
              : err?.message || 'Failed to extract article',
        })
      );
    }
  });
}

function apiProxyPlugin() {
  return {
    name: 'api-proxy',
    configureServer(server) {
      attachProxyMiddleware(server, '/api/x-proxy', false);
      attachProxyMiddleware(server, '/api/jobs-proxy', true);
      attachArticlesProxyMiddleware(server);
      attachArticleReaderMiddleware(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiProxyPlugin()],
});
