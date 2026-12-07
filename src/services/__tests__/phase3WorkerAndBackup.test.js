import { beforeEach, describe, expect, it } from 'vitest';
import worker, {
  checkRateLimit,
  isAllowedArticlesUrl,
  isAllowedOrigin,
  isAllowedReaderUrl,
  resetRateLimitStore,
} from '../../../worker/index.js';

describe('Cloudflare Worker security & rate limiting', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('validates Origin and Sec-Fetch-Site headers', () => {
    const sameOriginReq = new Request('https://nous.example.com/api/article-reader', {
      method: 'POST',
      headers: { Origin: 'https://nous.example.com' },
    });
    expect(isAllowedOrigin(sameOriginReq)).toBe(true);

    const localhostReq = new Request('https://nous.example.com/api/article-reader', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(isAllowedOrigin(localhostReq)).toBe(true);

    const evilOriginReq = new Request('https://nous.example.com/api/article-reader', {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(isAllowedOrigin(evilOriginReq)).toBe(false);

    const crossSiteFetchReq = new Request('https://nous.example.com/api/articles-proxy', {
      method: 'POST',
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });
    expect(isAllowedOrigin(crossSiteFetchReq)).toBe(false);
  });

  it('enforces per-IP sliding-window rate limits', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 30; i += 1) {
      expect(checkRateLimit('203.0.113.5', 'article-reader', 30, t0 + i * 100).allowed).toBe(true);
    }
    expect(checkRateLimit('203.0.113.5', 'article-reader', 30, t0 + 5000).allowed).toBe(false);
    // After 61s window expires, requests are allowed again
    expect(checkRateLimit('203.0.113.5', 'article-reader', 30, t0 + 61_000).allowed).toBe(true);
  });

  it('blocks non-https and private/loopback SSRF targets', () => {
    expect(isAllowedReaderUrl('http://example.com/post')).toBe(false);
    expect(isAllowedReaderUrl('https://127.0.0.1/admin')).toBe(false);
    expect(isAllowedReaderUrl('https://192.168.1.10/secret')).toBe(false);
    expect(isAllowedReaderUrl('https://10.0.0.1/internal')).toBe(false);
    expect(isAllowedReaderUrl('https://localhost:8787/test')).toBe(false);
    expect(isAllowedReaderUrl('https://openai.com/research')).toBe(true);

    expect(isAllowedArticlesUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedArticlesUrl('https://hn.algolia.com/api/v1/search')).toBe(true);
  });

  it('returns HTTP 403 on unauthorized origin and HTTP 413 on >32KB payload', async () => {
    const forbiddenRes = await worker.fetch(
      new Request('https://nous.example.com/api/article-reader', {
        method: 'POST',
        headers: {
          Origin: 'https://attacker.example.com',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: 'https://openai.com/news' }),
      }),
      {}
    );
    expect(forbiddenRes.status).toBe(403);

    const bigBody = JSON.stringify({ url: `https://openai.com/${'a'.repeat(33 * 1024)}` });
    const tooLargeRes = await worker.fetch(
      new Request('https://nous.example.com/api/article-reader', {
        method: 'POST',
        headers: {
          Origin: 'https://nous.example.com',
          'Content-Type': 'application/json',
        },
        body: bigBody,
      }),
      {}
    );
    expect(tooLargeRes.status).toBe(413);
  });

  it('returns HTTP 429 JSON error when /api/article-reader exceeds 30 req/min', async () => {
    for (let i = 0; i < 30; i += 1) {
      const res = await worker.fetch(
        new Request('https://nous.example.com/api/article-reader', {
          method: 'POST',
          headers: {
            Origin: 'https://nous.example.com',
            'CF-Connecting-IP': '198.51.100.42',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: 'http://invalid-scheme.local' }),
        }),
        {}
      );
      expect(res.status).toBe(403); // SSRF blocked after passing rate limiter
    }

    const limitedRes = await worker.fetch(
      new Request('https://nous.example.com/api/article-reader', {
        method: 'POST',
        headers: {
          Origin: 'https://nous.example.com',
          'CF-Connecting-IP': '198.51.100.42',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: 'https://openai.com/news' }),
      }),
      {}
    );
    expect(limitedRes.status).toBe(429);
    const json = await limitedRes.json();
    expect(json).toMatchObject({
      ok: false,
      error: 'Rate limit exceeded. Try again shortly.',
    });
  });
});
