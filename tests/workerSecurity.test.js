import { describe, expect, it } from 'vitest';
import {
  buildCorsHeaders,
  isAllowedOrigin,
  isAllowedReaderUrl,
  isPrivateOrBlockedHost,
} from '../worker/index.js';
import {
  isAllowedOaFulltextUrl,
  OA_FULLTEXT_ALLOWED_HOSTS,
} from '../worker/research/fulltext.js';

describe('Worker CORS & origin validation', () => {
  it('allows same-origin Worker host and localhost/127.0.0.1', () => {
    const sameOriginReq = new Request('https://nous.example.workers.dev/api/research/search?q=rag', {
      headers: { Origin: 'https://nous.example.workers.dev' },
    });
    const localhostReq = new Request('https://nous.example.workers.dev/api/articles-proxy', {
      headers: { Origin: 'http://localhost:5173' },
    });
    const loopbackReq = new Request('https://nous.example.workers.dev/api/articles-proxy', {
      headers: { Origin: 'http://127.0.0.1:4173' },
    });

    expect(isAllowedOrigin(sameOriginReq)).toBe(true);
    expect(isAllowedOrigin(localhostReq)).toBe(true);
    expect(isAllowedOrigin(loopbackReq)).toBe(true);

    const cors = buildCorsHeaders(localhostReq, 'POST, OPTIONS');
    expect(cors['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    expect(cors['Vary']).toBe('Origin');
  });

  it('rejects unauthorized cross-site origins and omits ACAO header', () => {
    const evilReq = new Request('https://nous.example.workers.dev/api/research/search?q=rag', {
      headers: { Origin: 'https://evil-attacker.example.com' },
    });
    const secCrossSiteReq = new Request('https://nous.example.workers.dev/api/articles-proxy', {
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });

    expect(isAllowedOrigin(evilReq)).toBe(false);
    expect(isAllowedOrigin(secCrossSiteReq)).toBe(false);

    const cors = buildCorsHeaders(evilReq, 'GET, OPTIONS');
    expect(cors['Access-Control-Allow-Origin']).toBeUndefined();
    expect(cors['Vary']).toBe('Origin');
  });
});

describe('Worker SSRF & private-IP protection', () => {
  it('blocks localhost, loopback, private IPv4 ranges, link-local metadata IP, and IPv6 literals', () => {
    const blockedHosts = [
      'localhost',
      'sub.localhost',
      'internal.local',
      '127.0.0.1',
      '10.0.0.1',
      '10.255.255.254',
      '192.168.1.1',
      '172.16.0.1',
      '169.254.169.254',
      '0.0.0.0',
      '::1',
      'fe80::1',
    ];
    for (const host of blockedHosts) {
      expect(isPrivateOrBlockedHost(host)).toBe(true);
    }

    expect(isPrivateOrBlockedHost('arxiv.org')).toBe(false);
    expect(isPrivateOrBlockedHost('export.arxiv.org')).toBe(false);
  });

  it('rejects non-HTTPS and private URLs in reader validator', () => {
    expect(isAllowedReaderUrl('http://arxiv.org/abs/2401.00001')).toBe(false);
    expect(isAllowedReaderUrl('https://127.0.0.1/secret')).toBe(false);
    expect(isAllowedReaderUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedReaderUrl('https://localhost/admin')).toBe(false);
    expect(isAllowedReaderUrl('https://arxiv.org/html/2401.00001')).toBe(true);
  });
});

describe('Open-Access fulltext allowlist', () => {
  it('allows legal open-access hosts and rejects non-allowlisted domains', () => {
    expect(OA_FULLTEXT_ALLOWED_HOSTS).toContain('arxiv.org');
    expect(OA_FULLTEXT_ALLOWED_HOSTS).toContain('europepmc.org');
    expect(OA_FULLTEXT_ALLOWED_HOSTS).toContain('doaj.org');

    expect(
      isAllowedOaFulltextUrl('https://arxiv.org/html/2407.08608', isPrivateOrBlockedHost)
    ).toBe(true);
    expect(
      isAllowedOaFulltextUrl('https://europepmc.org/article/PMC/10700001', isPrivateOrBlockedHost)
    ).toBe(true);
    expect(
      isAllowedOaFulltextUrl('https://sci-hub.se/10.1000/blocked', isPrivateOrBlockedHost)
    ).toBe(false);
    expect(
      isAllowedOaFulltextUrl('https://169.254.169.254/latest', isPrivateOrBlockedHost)
    ).toBe(false);
    expect(
      isAllowedOaFulltextUrl('http://arxiv.org/html/2407.08608', isPrivateOrBlockedHost)
    ).toBe(false);
  });
});
