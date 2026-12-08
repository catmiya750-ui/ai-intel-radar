const DB_NAME = 'ai_tech_intel_articles_db';
const DB_VERSION = 7;
const ARTICLES_STORE = 'articles';
const CHECKPOINTS_STORE = 'syncCheckpoints';
const SEEN_JOBS_STORE = 'seenJobs';
const RESEARCH_PAPERS_STORE = 'researchPapers';
const HIGHLIGHTS_STORE = 'highlights';
const OBSOLETE_PERSONAL_STORES = [
  'skills',
  'learningLog',
  'goals',
  'skillDemandSnapshots',
  'applications',
  'practiceCards',
];

const memoryArticles = new Map();
const memoryCheckpoints = new Map();
const memorySeenJobs = new Map();
const memoryResearchPapers = new Map();
const memoryHighlights = new Map();

function hasIndexedDB() {
  return typeof indexedDB !== 'undefined';
}

function openDb() {
  if (!hasIndexedDB()) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ARTICLES_STORE)) {
        const store = db.createObjectStore(ARTICLES_STORE, { keyPath: 'id' });
        store.createIndex('canonicalUrl', 'canonicalUrl', { unique: true });
        store.createIndex('publishedAt', 'publishedAt', { unique: false });
        store.createIndex('trendingScore', 'scores.trending', { unique: false });
        store.createIndex('discoverySource', 'discoverySource', { unique: false });
        store.createIndex('categories', 'categories', {
          unique: false,
          multiEntry: true,
        });
      }
      if (!db.objectStoreNames.contains(CHECKPOINTS_STORE)) {
        db.createObjectStore(CHECKPOINTS_STORE, { keyPath: 'sourceId' });
      }
      if (!db.objectStoreNames.contains(SEEN_JOBS_STORE)) {
        const seenStore = db.createObjectStore(SEEN_JOBS_STORE, { keyPath: 'id' });
        seenStore.createIndex('seenAt', 'seenAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(RESEARCH_PAPERS_STORE)) {
        const paperStore = db.createObjectStore(RESEARCH_PAPERS_STORE, {
          keyPath: 'id',
        });
        paperStore.createIndex('savedAt', 'savedAt', { unique: false });
        paperStore.createIndex('lastOpenedAt', 'lastOpenedAt', { unique: false });
        paperStore.createIndex('tags', 'tags', { unique: false, multiEntry: true });
      }
      if (!db.objectStoreNames.contains(HIGHLIGHTS_STORE)) {
        const hlStore = db.createObjectStore(HIGHLIGHTS_STORE, { keyPath: 'id' });
        hlStore.createIndex('paperId', 'paperId', { unique: false });
        hlStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      for (const obsolete of OBSOLETE_PERSONAL_STORES) {
        if (db.objectStoreNames.contains(obsolete)) {
          db.deleteObjectStore(obsolete);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllArticles() {
  const db = await openDb().catch(() => null);
  if (!db) {
    return Array.from(memoryArticles.values());
  }
  const tx = db.transaction(ARTICLES_STORE, 'readonly');
  const store = tx.objectStore(ARTICLES_STORE);
  const all = await reqToPromise(store.getAll());
  db.close();
  return Array.isArray(all) ? all : [];
}

export async function getArticleCount() {
  const db = await openDb().catch(() => null);
  if (!db) {
    return memoryArticles.size;
  }
  const tx = db.transaction(ARTICLES_STORE, 'readonly');
  const count = await reqToPromise(tx.objectStore(ARTICLES_STORE).count());
  db.close();
  return Number(count) || 0;
}

export async function getRecentArticles({ limit = 350 } = {}) {
  const all = await getAllArticles();
  if (all.length <= limit) return all;
  return [...all]
    .sort((a, b) => {
      const scoreDiff = (b.scores?.trending || 0) - (a.scores?.trending || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0);
    })
    .slice(0, limit);
}

export async function upsertArticles(articles = []) {
  if (!Array.isArray(articles) || articles.length === 0) return [];
  const db = await openDb().catch(() => null);

  if (!db) {
    for (const art of articles) {
      if (!art?.canonicalUrl) continue;
      const existing = Array.from(memoryArticles.values()).find(
        (a) => a.canonicalUrl === art.canonicalUrl
      );
      const merged = existing
        ? {
            ...existing,
            ...art,
            id: existing.id,
            collectedAt: existing.collectedAt,
            updatedAt: new Date().toISOString(),
          }
        : art;
      memoryArticles.set(merged.id, merged);
    }
    return articles;
  }

  const tx = db.transaction(ARTICLES_STORE, 'readwrite');
  const store = tx.objectStore(ARTICLES_STORE);
  const canonicalIdx = store.index('canonicalUrl');

  for (const art of articles) {
    if (!art?.canonicalUrl || !art?.id) continue;
    const existing = await reqToPromise(canonicalIdx.get(art.canonicalUrl)).catch(
      () => null
    );
    const merged = existing
      ? {
          ...existing,
          ...art,
          id: existing.id,
          collectedAt: existing.collectedAt || art.collectedAt,
          relatedArticleIds: Array.from(
            new Set([
              ...(existing.relatedArticleIds || []),
              ...(art.relatedArticleIds || []),
            ])
          ),
          updatedAt: new Date().toISOString(),
        }
      : art;
    store.put(merged);
  }

  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return articles;
}

export async function pruneOldArticles({
  maxAgeDays = 30,
  maxCount = 5000,
} = {}) {
  const all = await getAllArticles();
  if (all.length === 0) return { removed: 0, remaining: 0 };

  const cutoffMs = Date.now() - maxAgeDays * 24 * 3600 * 1000;
  const sortedNewest = [...all].sort(
    (a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0)
  );

  const idsToDelete = new Set();
  sortedNewest.forEach((art, idx) => {
    const pubMs = Date.parse(art.publishedAt || art.collectedAt || 0);
    if (idx >= maxCount || (pubMs > 0 && pubMs < cutoffMs)) {
      idsToDelete.add(art.id);
    }
  });

  if (idsToDelete.size === 0) {
    return { removed: 0, remaining: all.length };
  }

  const db = await openDb().catch(() => null);
  if (!db) {
    for (const id of idsToDelete) memoryArticles.delete(id);
    return { removed: idsToDelete.size, remaining: memoryArticles.size };
  }

  const tx = db.transaction(ARTICLES_STORE, 'readwrite');
  const store = tx.objectStore(ARTICLES_STORE);
  for (const id of idsToDelete) {
    store.delete(id);
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();

  return { removed: idsToDelete.size, remaining: all.length - idsToDelete.size };
}

export async function getAllSyncCheckpoints() {
  const db = await openDb().catch(() => null);
  if (!db) {
    return Object.fromEntries(memoryCheckpoints.entries());
  }
  const tx = db.transaction(CHECKPOINTS_STORE, 'readonly');
  const store = tx.objectStore(CHECKPOINTS_STORE);
  const rows = await reqToPromise(store.getAll());
  db.close();
  const map = {};
  for (const row of rows || []) {
    if (row?.sourceId) map[row.sourceId] = row;
  }
  return map;
}

export async function saveSyncCheckpoint(checkpoint) {
  if (!checkpoint?.sourceId) return;
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryCheckpoints.set(checkpoint.sourceId, checkpoint);
    return;
  }
  const tx = db.transaction(CHECKPOINTS_STORE, 'readwrite');
  tx.objectStore(CHECKPOINTS_STORE).put(checkpoint);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
export async function saveResearchPaper(paper) {
  if (!paper?.id) return null;
  const nowIso = new Date().toISOString();
  const existing = await getResearchPaper(paper.id);
  const record = {
    ...existing,
    ...paper,
    tags: Array.isArray(paper.tags) ? paper.tags : existing?.tags || [],
    progress:
      typeof paper.progress === 'number' ? paper.progress : existing?.progress ?? 0,
    savedAt: existing?.savedAt || paper.savedAt || nowIso,
    lastOpenedAt: paper.lastOpenedAt || existing?.lastOpenedAt || nowIso,
  };

  const db = await openDb().catch(() => null);
  if (!db) {
    memoryResearchPapers.set(record.id, record);
    return record;
  }
  const tx = db.transaction(RESEARCH_PAPERS_STORE, 'readwrite');
  tx.objectStore(RESEARCH_PAPERS_STORE).put(record);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return record;
}

export async function getResearchPaper(paperId) {
  if (!paperId) return null;
  const db = await openDb().catch(() => null);
  if (!db) return memoryResearchPapers.get(paperId) || null;
  const tx = db.transaction(RESEARCH_PAPERS_STORE, 'readonly');
  const row = await reqToPromise(tx.objectStore(RESEARCH_PAPERS_STORE).get(paperId));
  db.close();
  return row || null;
}

export async function getAllResearchPapers() {
  const db = await openDb().catch(() => null);
  if (!db) return Array.from(memoryResearchPapers.values());
  const tx = db.transaction(RESEARCH_PAPERS_STORE, 'readonly');
  const rows = await reqToPromise(tx.objectStore(RESEARCH_PAPERS_STORE).getAll());
  db.close();
  return Array.isArray(rows) ? rows : [];
}

export async function deleteResearchPaper(paperId) {
  if (!paperId) return;
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryResearchPapers.delete(paperId);
    return;
  }
  const tx = db.transaction(RESEARCH_PAPERS_STORE, 'readwrite');
  tx.objectStore(RESEARCH_PAPERS_STORE).delete(paperId);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function updatePaperProgress(paperId, progress, lastOpenedAt = new Date().toISOString()) {
  const existing = await getResearchPaper(paperId);
  if (!existing) return null;
  const clamped = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  return saveResearchPaper({
    ...existing,
    progress: clamped,
    lastOpenedAt,
  });
}

export async function updatePaperTags(paperId, tags = []) {
  const existing = await getResearchPaper(paperId);
  if (!existing) return null;
  const cleanTags = Array.from(
    new Set((tags || []).map((t) => String(t).trim()).filter(Boolean))
  );
  return saveResearchPaper({
    ...existing,
    tags: cleanTags,
  });
}

export async function upsertResearchPapers(papers = []) {
  for (const p of papers || []) {
    if (p?.id) await saveResearchPaper(p);
  }
}

export async function saveHighlight(highlight) {
  if (!highlight?.id || !highlight?.paperId) return null;
  const record = {
    color: 'cyan',
    note: '',
    anchor: { sectionTitle: '', snippetPrefix: '' },
    createdAt: new Date().toISOString(),
    ...highlight,
  };
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryHighlights.set(record.id, record);
    return record;
  }
  const tx = db.transaction(HIGHLIGHTS_STORE, 'readwrite');
  tx.objectStore(HIGHLIGHTS_STORE).put(record);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return record;
}

export async function getHighlightsForPaper(paperId) {
  if (!paperId) return [];
  const db = await openDb().catch(() => null);
  if (!db) {
    return Array.from(memoryHighlights.values()).filter((h) => h.paperId === paperId);
  }
  const tx = db.transaction(HIGHLIGHTS_STORE, 'readonly');
  const idx = tx.objectStore(HIGHLIGHTS_STORE).index('paperId');
  const rows = await reqToPromise(idx.getAll(paperId));
  db.close();
  return Array.isArray(rows) ? rows : [];
}

export async function getAllHighlights() {
  const db = await openDb().catch(() => null);
  if (!db) return Array.from(memoryHighlights.values());
  const tx = db.transaction(HIGHLIGHTS_STORE, 'readonly');
  const rows = await reqToPromise(tx.objectStore(HIGHLIGHTS_STORE).getAll());
  db.close();
  return Array.isArray(rows) ? rows : [];
}

export async function updateHighlightNote(id, note) {
  if (!id) return null;
  const db = await openDb().catch(() => null);
  if (!db) {
    const existing = memoryHighlights.get(id);
    if (!existing) return null;
    const updated = { ...existing, note: String(note || '') };
    memoryHighlights.set(id, updated);
    return updated;
  }
  const tx = db.transaction(HIGHLIGHTS_STORE, 'readwrite');
  const store = tx.objectStore(HIGHLIGHTS_STORE);
  const existing = await reqToPromise(store.get(id));
  if (!existing) {
    db.close();
    return null;
  }
  const updated = { ...existing, note: String(note || '') };
  store.put(updated);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return updated;
}

export async function deleteHighlight(id) {
  if (!id) return;
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryHighlights.delete(id);
    return;
  }
  const tx = db.transaction(HIGHLIGHTS_STORE, 'readwrite');
  tx.objectStore(HIGHLIGHTS_STORE).delete(id);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function upsertHighlights(list = []) {
  for (const hl of list || []) {
    if (hl?.id && hl?.paperId) await saveHighlight(hl);
  }
}

export async function clearArticlesDB() {
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryArticles.clear();
    return;
  }
  const tx = db.transaction(ARTICLES_STORE, 'readwrite');
  tx.objectStore(ARTICLES_STORE).clear();
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000;

export async function getAllSeenJobIds(nowMs = Date.now()) {
  const cutoff = nowMs - THIRTY_DAYS_MS;
  const db = await openDb().catch(() => null);
  if (!db) {
    const valid = new Set();
    for (const [id, seenAt] of memorySeenJobs.entries()) {
      if (seenAt >= cutoff) valid.add(id);
      else memorySeenJobs.delete(id);
    }
    return valid;
  }

  const tx = db.transaction(SEEN_JOBS_STORE, 'readonly');
  const rows = await reqToPromise(tx.objectStore(SEEN_JOBS_STORE).getAll());
  db.close();

  const valid = new Set();
  for (const row of rows || []) {
    if (row?.id && (row.seenAt || 0) >= cutoff) {
      valid.add(row.id);
    }
  }
  return valid;
}

export async function markJobsAsSeen(jobIds = [], nowMs = Date.now()) {
  const cleanIds = Array.from(new Set((jobIds || []).filter(Boolean)));
  if (cleanIds.length === 0) return;

  const cutoff = nowMs - THIRTY_DAYS_MS;
  const db = await openDb().catch(() => null);
  if (!db) {
    for (const id of cleanIds) memorySeenJobs.set(id, nowMs);
    for (const [id, ts] of memorySeenJobs.entries()) {
      if (ts < cutoff) memorySeenJobs.delete(id);
    }
    return;
  }

  const tx = db.transaction(SEEN_JOBS_STORE, 'readwrite');
  const store = tx.objectStore(SEEN_JOBS_STORE);
  const existing = await reqToPromise(store.getAll()).catch(() => []);
  for (const row of existing || []) {
    if (row?.id && (row.seenAt || 0) < cutoff) {
      store.delete(row.id);
    }
  }
  for (const id of cleanIds) {
    store.put({ id, seenAt: nowMs });
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
