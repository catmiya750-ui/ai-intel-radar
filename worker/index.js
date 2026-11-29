const ALLOWED_PREFIXES = [
  'https://api.brightdata.com/',
  'https://api.weirapp.io/',
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/x-proxy') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: CORS_HEADERS,
        });
      }

      if (request.method !== 'POST') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
          status: 405,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      }

      try {
        const { targetUrl, method = 'POST', headers = {}, body } =
          await request.json();

        if (
          typeof targetUrl !== 'string' ||
          !ALLOWED_PREFIXES.some((prefix) => targetUrl.startsWith(prefix))
        ) {
          return new Response(
            JSON.stringify({
              error:
                'Forbidden: targetUrl must start with https://api.brightdata.com/ or https://api.weirapp.io/',
            }),
            {
              status: 403,
              headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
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

        const responseHeaders = new Headers(CORS_HEADERS);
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
          JSON.stringify({ error: err?.message || 'Proxy request failed' }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
          }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};
