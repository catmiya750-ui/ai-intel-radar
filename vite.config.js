import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import { isAllowedArticlesUrl } from './worker/index.js';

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

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      let upstreamRes;
      try {
        upstreamRes = await fetch(targetUrl, {
          method: effectiveMethod === 'HEAD' ? 'HEAD' : 'GET',
          headers,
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

function apiProxyPlugin() {
  return {
    name: 'api-proxy',
    configureServer(server) {
      attachProxyMiddleware(server, '/api/x-proxy', false);
      attachProxyMiddleware(server, '/api/jobs-proxy', true);
      attachArticlesProxyMiddleware(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiProxyPlugin()],
});
