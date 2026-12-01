export function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(text = '') {
  return String(text)
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 1114111
        ? String.fromCodePoint(n)
        : '';
    });
}

export function sanitizeText(rawHtml, maxLength = 420) {
  if (typeof rawHtml !== 'string') return null;
  const withoutScripts = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const stripped = withoutScripts.replace(/<[^>]+>/g, ' ');
  const decoded = decodeHtmlEntities(stripped)
    .replace(/\s+/g, ' ')
    .trim();
  if (!decoded) return null;
  if (decoded.length <= maxLength) return decoded;
  return `${decoded.slice(0, maxLength - 1).trim()}…`;
}

export function extractHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return null;
  }
}

export async function mapWithConcurrency(items, limit, workerFn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(limit, Math.max(1, items.length)) },
    async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        try {
          results[idx] = await workerFn(items[idx], idx);
        } catch {
          results[idx] = null;
        }
      }
    }
  );
  await Promise.all(workers);
  return results.filter(Boolean);
}

export async function proxyFetch(
  targetUrl,
  { allowCustomRss = false, etag = null, lastModified = null, headers = {} } = {}
) {
  const reqHeaders = { ...headers };
  if (etag) reqHeaders['If-None-Match'] = etag;
  if (lastModified) reqHeaders['If-Modified-Since'] = lastModified;

  const res = await fetch('/api/articles-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetUrl,
      method: 'GET',
      headers: reqHeaders,
      allowCustomRss,
    }),
  });

  if (res.status === 304) {
    return {
      status: 304,
      notModified: true,
      text: '',
      etag: res.headers.get('etag') || etag,
      lastModified: res.headers.get('last-modified') || lastModified,
    };
  }

  const text = await res.text();
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = JSON.parse(text);
      if (errJson?.status) {
        detail = `HTTP ${errJson.status}${errJson.statusText ? ` ${errJson.statusText}` : ''}`;
      } else if (errJson?.error) {
        detail = errJson.error;
      }
    } catch {
      // Keep status detail
    }
    throw new Error(`${detail} from ${extractHostname(targetUrl) || targetUrl}`);
  }

  return {
    status: res.status,
    notModified: false,
    text,
    etag: res.headers.get('etag') || null,
    lastModified: res.headers.get('last-modified') || null,
  };
}

export function parseXmlFeed(xmlText) {
  if (typeof xmlText !== 'string' || !xmlText.trim()) return [];
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const rssItems = Array.from(doc.querySelectorAll('item'));
    if (rssItems.length > 0) {
      return rssItems.map((node) => {
        const getTag = (sel) => node.querySelector(sel)?.textContent?.trim() || '';
        const sourceEl = node.querySelector('source, News\\:Source, news\\:source');
        const enclosure = node.querySelector('enclosure[url], media\\:content[url], media\\:thumbnail[url]');
        const link =
          getTag('link') ||
          node.querySelector('link')?.getAttribute('href') ||
          getTag('guid');
        const categories = Array.from(node.querySelectorAll('category'))
          .map((c) => c.textContent?.trim())
          .filter(Boolean);
        return {
          title: getTag('title'),
          link,
          description: getTag('description') || getTag('content\\:encoded') || getTag('summary'),
          pubDate: getTag('pubDate') || getTag('dc\\:date') || getTag('published'),
          updated: getTag('updated'),
          author: getTag('dc\\:creator') || getTag('author') || null,
          sourceName: sourceEl?.textContent?.trim() || null,
          guid: getTag('guid') || link,
          thumbnailUrl: enclosure?.getAttribute('url') || null,
          categories,
        };
      });
    }

    const atomEntries = Array.from(doc.querySelectorAll('entry'));
    if (atomEntries.length > 0) {
      return atomEntries.map((node) => {
        const getTag = (sel) => node.querySelector(sel)?.textContent?.trim() || '';
        const links = Array.from(node.querySelectorAll('link'));
        const altLink =
          links.find((l) => l.getAttribute('rel') === 'alternate')?.getAttribute('href') ||
          links[0]?.getAttribute('href') ||
          '';
        const pdfLink =
          links.find((l) => l.getAttribute('title') === 'pdf')?.getAttribute('href') || null;
        const authors = Array.from(node.querySelectorAll('author > name'))
          .map((a) => a.textContent?.trim())
          .filter(Boolean);
        const categories = Array.from(node.querySelectorAll('category'))
          .map((c) => c.getAttribute('term') || c.textContent?.trim())
          .filter(Boolean);
        return {
          title: getTag('title'),
          link: altLink,
          pdfLink,
          description: getTag('summary') || getTag('content'),
          pubDate: getTag('published') || getTag('updated'),
          updated: getTag('updated'),
          author: authors.length > 0 ? authors.join(', ') : null,
          sourceName: null,
          guid: getTag('id') || altLink,
          thumbnailUrl: null,
          categories,
        };
      });
    }
  }
  return [];
}

export function buildUnifiedArticle(fields) {
  const safeUrl = sanitizeUrl(fields.url);
  if (!safeUrl || !fields.title) return null;
  const nowIso = new Date().toISOString();
  return {
    id: fields.id || safeUrl,
    externalId: fields.externalId ?? null,
    title: sanitizeText(fields.title, 260) || fields.title.trim(),
    description: fields.description ? sanitizeText(fields.description, 420) : null,
    url: safeUrl,
    canonicalUrl: fields.canonicalUrl || safeUrl,
    publisher: fields.publisher || extractHostname(safeUrl) || null,
    discoverySource: fields.discoverySource,
    author: fields.author || null,
    publishedAt: fields.publishedAt || nowIso,
    collectedAt: fields.collectedAt || nowIso,
    updatedAt: fields.updatedAt || null,
    categories: Array.isArray(fields.categories) ? fields.categories : [],
    domainGroup: fields.domainGroup || 'Technology',
    keywords: Array.isArray(fields.keywords) ? fields.keywords : [],
    thumbnailUrl: sanitizeUrl(fields.thumbnailUrl) || null,
    language: fields.language || null,
    country: fields.country || null,
    popularity: {
      score:
        typeof fields.popularity?.score === 'number'
          ? fields.popularity.score
          : null,
      comments:
        typeof fields.popularity?.comments === 'number'
          ? fields.popularity.comments
          : null,
      reactions:
        typeof fields.popularity?.reactions === 'number'
          ? fields.popularity.reactions
          : null,
    },
    scores: {
      relevance: fields.scores?.relevance ?? 0,
      freshness: fields.scores?.freshness ?? 0,
      credibility: fields.scores?.credibility ?? 0,
      corroboration: fields.scores?.corroboration ?? 0,
      trending: fields.scores?.trending ?? 0,
    },
    relatedArticleIds: Array.isArray(fields.relatedArticleIds)
      ? fields.relatedArticleIds
      : [],
    sourceType: fields.sourceType || 'Unverified',
    verificationStatus: fields.verificationStatus || 'unverified',
    contentStatus: fields.contentStatus || 'excerpt',
  };
}
