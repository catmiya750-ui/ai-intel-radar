import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ALLOWED_PROXY_HOSTS = ['api.brightdata.com', 'api.weirapp.io'];

function xApiProxyPlugin() {
  return {
    name: 'x-api-proxy',
    configureServer(server) {
      server.middlewares.use('/api/x-proxy', async (req, res) => {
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

          const parsed = new URL(targetUrl);
          if (
            parsed.protocol !== 'https:' ||
            !ALLOWED_PROXY_HOSTS.includes(parsed.hostname)
          ) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: `Host ${parsed.hostname} is not in ALLOWED_PROXY_HOSTS`,
              })
            );
            return;
          }

          const upstreamRes = await fetch(targetUrl, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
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
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), xApiProxyPlugin()],
});
