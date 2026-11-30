import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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

function apiProxyPlugin() {
  return {
    name: 'api-proxy',
    configureServer(server) {
      attachProxyMiddleware(server, '/api/x-proxy', false);
      attachProxyMiddleware(server, '/api/jobs-proxy', true);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiProxyPlugin()],
});
