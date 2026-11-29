import { BUILDER_RSS_FEEDS } from '../constants/settings';

export const DATA_CACHE_KEY = 'ai_tech_intel_radar_cache_v1';
export const BOOKMARKS_STORAGE_KEY = 'ai_tech_intel_radar_bookmarks_v1';

const ARXIV_API_URL =
  'https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=20';
const HF_DAILY_PAPERS_URL = 'https://huggingface.co/api/daily_papers';
const HN_ALGOLIA_URL =
  'https://hn.algolia.com/api/v1/search_by_date?query=AI&tags=story&hitsPerPage=20';

function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateText(text, maxLength = 220) {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}...`;
}

function normalizeUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.origin}${pathname}${parsed.search}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function parseTimestamp(dateStr) {
  if (!dateStr) return 0;
  const ts = Date.parse(dateStr);
  return Number.isNaN(ts) ? 0 : ts;
}

function dedupeAndSort(items) {
  const seen = new Map();
  for (const item of items) {
    if (!item || !item.url) continue;
    const key = normalizeUrl(item.url);
    if (!seen.has(key)) {
      seen.set(key, item);
    }
  }
  return Array.from(seen.values()).sort((a, b) => {
    const diff = (b.timestamp || 0) - (a.timestamp || 0);
    if (diff !== 0) return diff;
    return (a.title || '').localeCompare(b.title || '');
  });
}

function deriveSourceName(feed) {
  if (feed.name) return feed.name;
  try {
    return new URL(feed.url).hostname.replace(/^www\./, '');
  } catch {
    return 'Custom Feed';
  }
}

function parseXmlFeed(xmlText, feedMeta) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid XML feed');
  }

  const rssItems = Array.from(doc.querySelectorAll('item'));
  if (rssItems.length > 0) {
    return rssItems.slice(0, 15).map((item, idx) => {
      const title = item.querySelector('title')?.textContent?.trim() || 'Untitled';
      const link = item.querySelector('link')?.textContent?.trim() || '';
      const pubDate =
        item.querySelector('pubDate')?.textContent?.trim() ||
        item.querySelector('dc\\:date, date')?.textContent?.trim() ||
        '';
      const rawDesc =
        item.querySelector('description')?.textContent ||
        item.querySelector('content\\:encoded, encoded')?.textContent ||
        '';

      return {
        id: `${feedMeta.id}-${idx}-${normalizeUrl(link)}`,
        title,
        url: link,
        source: deriveSourceName(feedMeta),
        category: feedMeta.category || 'Tech News',
        publishedAt: pubDate,
        timestamp: parseTimestamp(pubDate),
        excerpt: truncateText(stripHtml(rawDesc)),
      };
    });
  }

  const atomEntries = Array.from(doc.querySelectorAll('entry'));
  return atomEntries.slice(0, 15).map((entry, idx) => {
    const title = entry.querySelector('title')?.textContent?.trim() || 'Untitled';
    const linkEl =
      entry.querySelector('link[rel="alternate"]') || entry.querySelector('link');
    const link = linkEl?.getAttribute('href') || linkEl?.textContent?.trim() || '';
    const pubDate =
      entry.querySelector('published')?.textContent?.trim() ||
      entry.querySelector('updated')?.textContent?.trim() ||
      '';
    const rawDesc =
      entry.querySelector('summary')?.textContent ||
      entry.querySelector('content')?.textContent ||
      '';

    return {
      id: `${feedMeta.id}-${idx}-${normalizeUrl(link)}`,
      title,
      url: link,
      source: deriveSourceName(feedMeta),
      category: feedMeta.category || 'Tech News',
      publishedAt: pubDate,
      timestamp: parseTimestamp(pubDate),
      excerpt: truncateText(stripHtml(rawDesc)),
    };
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRssFeed(feedMeta) {
  const rss2jsonUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(
    feedMeta.url
  )}`;

  try {
    const res = await fetchWithTimeout(rss2jsonUrl);
    if (res.ok) {
      const data = await res.json();
      if (data.status === 'ok' && Array.isArray(data.items)) {
        const feedTitle = feedMeta.name || data.feed?.title || deriveSourceName(feedMeta);
        return data.items.slice(0, 15).map((item, idx) => ({
          id: `${feedMeta.id}-${idx}-${normalizeUrl(item.link)}`,
          title: stripHtml(item.title) || 'Untitled',
          url: item.link,
          source: feedTitle,
          category: feedMeta.category || 'Tech News',
          publishedAt: item.pubDate || '',
          timestamp: parseTimestamp(item.pubDate),
          excerpt: truncateText(stripHtml(item.description || item.content || '')),
        }));
      }
    }
  } catch {
    // Fallback to allorigins raw XML below
  }

  const allOriginsUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(
    feedMeta.url
  )}`;
  const fallbackRes = await fetchWithTimeout(allOriginsUrl);
  if (!fallbackRes.ok) {
    throw new Error(`Failed to fetch RSS feed: ${feedMeta.url}`);
  }
  const xmlText = await fallbackRes.text();
  return parseXmlFeed(xmlText, feedMeta);
}

export async function fetchArxivPapers() {
  let xmlText = '';
  try {
    const directRes = await fetchWithTimeout(ARXIV_API_URL);
    if (directRes.ok) {
      xmlText = await directRes.text();
    }
  } catch {
    // Fallback to CORS proxy if browser blocks export.arxiv.org
  }

  if (!xmlText) {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(ARXIV_API_URL)}`;
    const proxyRes = await fetchWithTimeout(proxyUrl);
    if (!proxyRes.ok) {
      throw new Error(`arXiv API returned HTTP ${proxyRes.status}`);
    }
    xmlText = await proxyRes.text();
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const entries = Array.from(doc.querySelectorAll('entry'));

  return entries.map((entry, idx) => {
    const idUrl = entry.querySelector('id')?.textContent?.trim() || '';
    const title = (entry.querySelector('title')?.textContent || 'Untitled')
      .replace(/\s+/g, ' ')
      .trim();
    const summary = (entry.querySelector('summary')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const published = entry.querySelector('published')?.textContent?.trim() || '';
    const authors = Array.from(entry.querySelectorAll('author > name'))
      .map((el) => el.textContent?.trim())
      .filter(Boolean);

    const pdfLinkEl = entry.querySelector('link[title="pdf"]');
    const pdfUrl =
      pdfLinkEl?.getAttribute('href') ||
      (idUrl ? idUrl.replace('/abs/', '/pdf/') : '');

    const categories = Array.from(entry.querySelectorAll('category'))
      .map((c) => c.getAttribute('term'))
      .filter(Boolean)
      .slice(0, 3);

    return {
      id: `arxiv-${idx}-${normalizeUrl(idUrl)}`,
      title,
      url: idUrl,
      pdfUrl,
      authors,
      abstract: summary,
      publishedAt: published,
      timestamp: parseTimestamp(published),
      source: 'arXiv',
      tags: categories,
    };
  });
}

export async function fetchHfDailyPapers() {
  const res = await fetchWithTimeout(HF_DAILY_PAPERS_URL);
  if (!res.ok) {
    throw new Error(`HF Daily Papers returned HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data.slice(0, 20).map((entry, idx) => {
    const paper = entry.paper || entry;
    const arxivId = paper.id || '';
    const absUrl = arxivId
      ? `https://arxiv.org/abs/${arxivId}`
      : `https://huggingface.co/papers/${arxivId}`;
    const pdfUrl = arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : absUrl;
    const authors = Array.isArray(paper.authors)
      ? paper.authors.map((a) => a.name).filter(Boolean)
      : [];
    const published = entry.publishedAt || paper.publishedAt || '';

    return {
      id: `hf-${arxivId || idx}`,
      title: paper.title || entry.title || 'Untitled Paper',
      url: absUrl,
      pdfUrl,
      authors,
      abstract: paper.summary || entry.summary || '',
      publishedAt: published,
      timestamp: parseTimestamp(published),
      source: 'HF Daily Papers',
      upvotes: paper.upvotes ?? entry.upvotes ?? null,
      tags: ['Daily Paper'],
    };
  });
}

export async function fetchHackerNewsAiStories() {
  const res = await fetchWithTimeout(HN_ALGOLIA_URL);
  if (!res.ok) {
    throw new Error(`HN Algolia API returned HTTP ${res.status}`);
  }
  const data = await res.json();
  const hits = Array.isArray(data.hits) ? data.hits : [];

  return hits
    .filter((hit) => hit.title)
    .map((hit) => {
      const targetUrl =
        hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
      return {
        id: `hn-${hit.objectID}`,
        title: hit.title,
        url: targetUrl,
        hnUrl: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: 'Hacker News',
        category: 'Hacker News',
        publishedAt: hit.created_at || '',
        timestamp: parseTimestamp(hit.created_at),
        excerpt: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments by @${
          hit.author || 'unknown'
        }`,
        points: hit.points ?? 0,
        comments: hit.num_comments ?? 0,
      };
    });
}

export function loadCachedIntel() {
  try {
    const raw = localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedIntel(payload) {
  try {
    localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(bookmarks) {
  try {
    localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
  } catch {
    // Ignore quota errors gracefully
  }
}

export async function fetchAllIntelData(rssFeeds = []) {
  const labFeeds = rssFeeds.filter((f) => f.category !== 'Layoff News');

  const [labSettled, arxivSettled, hfSettled, builderSettled, hnSettled] =
    await Promise.all([
      Promise.allSettled(labFeeds.map((feed) => fetchRssFeed(feed))),
      Promise.allSettled([fetchArxivPapers()]),
      Promise.allSettled([fetchHfDailyPapers()]),
      Promise.allSettled(BUILDER_RSS_FEEDS.map((feed) => fetchRssFeed(feed))),
      Promise.allSettled([fetchHackerNewsAiStories()]),
    ]);

  const errors = [];

  const labItems = [];
  labSettled.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      labItems.push(...res.value);
    } else {
      errors.push(`RSS (${deriveSourceName(labFeeds[idx])}): ${res.reason?.message}`);
    }
  });

  const paperItems = [];
  if (arxivSettled[0].status === 'fulfilled') {
    paperItems.push(...arxivSettled[0].value);
  } else {
    errors.push(`arXiv: ${arxivSettled[0].reason?.message}`);
  }
  if (hfSettled[0].status === 'fulfilled') {
    paperItems.push(...hfSettled[0].value);
  } else {
    errors.push(`HF Daily Papers: ${hfSettled[0].reason?.message}`);
  }

  const socialItems = [];
  builderSettled.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      socialItems.push(...res.value);
    } else {
      errors.push(`Builder (${BUILDER_RSS_FEEDS[idx].name}): ${res.reason?.message}`);
    }
  });
  if (hnSettled[0].status === 'fulfilled') {
    socialItems.push(...hnSettled[0].value);
  } else {
    errors.push(`Hacker News: ${hnSettled[0].reason?.message}`);
  }

  const payload = {
    aiLabs: dedupeAndSort(labItems),
    researchPapers: dedupeAndSort(paperItems),
    builderSocials: dedupeAndSort(socialItems),
    lastUpdated: new Date().toISOString(),
    errors,
  };

  saveCachedIntel(payload);
  return payload;
}

export function formatPublishedDate(dateStr, timestamp) {
  const ts = timestamp || parseTimestamp(dateStr);
  if (!ts) return 'Recent';
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
