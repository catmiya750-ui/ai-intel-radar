export const OFFLINE_READER_CACHE_KEY = 'nous_offline_reader_cache_v1';
const MAX_OFFLINE_ARTICLES = 50;

function readCacheMap() {
  try {
    const raw = localStorage.getItem(OFFLINE_READER_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCacheMap(map) {
  try {
    localStorage.setItem(OFFLINE_READER_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function loadOfflineReaderArticle(url) {
  if (!url) return null;
  const map = readCacheMap();
  return map?.[url] || null;
}

export function isArticleOfflineReady(url) {
  const entry = loadOfflineReaderArticle(url);
  return Boolean(entry && typeof entry.markdown === 'string' && entry.markdown.trim());
}

export function saveOfflineReaderArticle(url, articleObj) {
  if (!url || !articleObj?.markdown) return;
  const map = readCacheMap();
  const keys = Object.keys(map);
  if (keys.length >= MAX_OFFLINE_ARTICLES && !map[url]) {
    delete map[keys[0]];
  }
  map[url] = {
    ...articleObj,
    cachedAt: new Date().toISOString(),
  };
  writeCacheMap(map);
}

export async function prefetchArticleMarkdown(url) {
  if (!url || !String(url).startsWith('https://')) {
    return { ok: false };
  }
  if (isArticleOfflineReady(url)) {
    return { ok: true, cached: true };
  }
  try {
    const res = await fetch('/api/article-reader', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (data?.ok && data.article?.markdown) {
      saveOfflineReaderArticle(url, data.article);
      return { ok: true, cached: false };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function prefetchSavedCollection(items = []) {
  const urls = items.map((i) => i?.url).filter(Boolean);
  let successCount = 0;
  for (let i = 0; i < urls.length; i += 2) {
    const batch = urls.slice(i, i + 2);
    const results = await Promise.all(batch.map((u) => prefetchArticleMarkdown(u)));
    successCount += results.filter((r) => r.ok).length;
  }
  return { total: urls.length, ready: successCount };
}
