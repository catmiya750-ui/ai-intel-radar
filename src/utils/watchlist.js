export const WATCHLIST_STORAGE_KEY = 'nous_watchlist_v1';

export function loadWatchlist() {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .filter((t) => typeof t === 'string' && t.trim())
          .map((t) => t.trim())
      )
    );
  } catch {
    return [];
  }
}

export function saveWatchlist(tags = []) {
  try {
    const clean = Array.from(
      new Set(
        (tags || [])
          .filter((t) => typeof t === 'string' && t.trim())
          .map((t) => t.trim())
      )
    );
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors
  }
}

export function matchWatchlistTags(text = '', watchlist = []) {
  if (!text || !Array.isArray(watchlist) || watchlist.length === 0) return [];
  const padded = ` ${String(text).toLowerCase()} `;
  const hits = [];

  for (const tag of watchlist) {
    const clean = String(tag || '').trim();
    if (!clean) continue;
    const escaped = clean.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (re.test(padded)) {
      hits.push(clean);
    }
  }
  return hits;
}

export function getItemWatchlistHits(item, watchlist = []) {
  if (!item || !Array.isArray(watchlist) || watchlist.length === 0) return [];
  const text = [
    item.title,
    item.companyName,
    item.company,
    item.publisher,
    item.source,
    item.description,
    item.excerpt,
    item.summary,
    item.authors,
    item.descriptionSnippet,
  ]
    .filter(Boolean)
    .join(' ');
  return matchWatchlistTags(text, watchlist);
}
