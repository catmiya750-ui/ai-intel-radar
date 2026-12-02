const DB_NAME = 'ai_tech_intel_articles_db';
const DB_VERSION = 2;
const ARTICLES_STORE = 'articles';
const CHECKPOINTS_STORE = 'syncCheckpoints';
const SKILLS_STORE = 'skills';
const LEARNING_LOG_STORE = 'learningLog';
const GOALS_STORE = 'goals';
const DEMAND_SNAPSHOTS_STORE = 'skillDemandSnapshots';

const memoryArticles = new Map();
const memoryCheckpoints = new Map();
const memoryStores = {
  [SKILLS_STORE]: new Map(),
  [LEARNING_LOG_STORE]: new Map(),
  [GOALS_STORE]: new Map(),
  [DEMAND_SNAPSHOTS_STORE]: new Map(),
};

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
      if (!db.objectStoreNames.contains(SKILLS_STORE)) {
        db.createObjectStore(SKILLS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(LEARNING_LOG_STORE)) {
        const logStore = db.createObjectStore(LEARNING_LOG_STORE, { keyPath: 'id' });
        logStore.createIndex('date', 'date', { unique: false });
        logStore.createIndex('skillIds', 'skillIds', {
          unique: false,
          multiEntry: true,
        });
      }
      if (!db.objectStoreNames.contains(GOALS_STORE)) {
        db.createObjectStore(GOALS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(DEMAND_SNAPSHOTS_STORE)) {
        const snapStore = db.createObjectStore(DEMAND_SNAPSHOTS_STORE, {
          keyPath: 'id',
        });
        snapStore.createIndex('capturedAt', 'capturedAt', { unique: false });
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

async function getAllFromStore(storeName) {
  const db = await openDb().catch(() => null);
  if (!db) {
    return Array.from(memoryStores[storeName]?.values() || []);
  }
  const tx = db.transaction(storeName, 'readonly');
  const all = await reqToPromise(tx.objectStore(storeName).getAll());
  db.close();
  return Array.isArray(all) ? all : [];
}

async function putManyInStore(storeName, items = []) {
  const list = Array.isArray(items) ? items.filter((x) => x && x.id) : [];
  if (list.length === 0) return [];
  const db = await openDb().catch(() => null);
  if (!db) {
    for (const item of list) {
      memoryStores[storeName].set(item.id, item);
    }
    return list;
  }
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const item of list) store.put(item);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return list;
}

async function deleteFromStore(storeName, id) {
  if (!id) return;
  const db = await openDb().catch(() => null);
  if (!db) {
    memoryStores[storeName]?.delete(id);
    return;
  }
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(id);
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export const getAllSkills = () => getAllFromStore(SKILLS_STORE);
export const upsertSkill = async (skill) => (await putManyInStore(SKILLS_STORE, [skill]))[0];
export const upsertSkills = (skills) => putManyInStore(SKILLS_STORE, skills);
export const deleteSkill = (id) => deleteFromStore(SKILLS_STORE, id);

export const getAllLearningLogs = () => getAllFromStore(LEARNING_LOG_STORE);
export const upsertLearningLog = async (entry) =>
  (await putManyInStore(LEARNING_LOG_STORE, [entry]))[0];
export const upsertLearningLogs = (entries) => putManyInStore(LEARNING_LOG_STORE, entries);
export const deleteLearningLog = (id) => deleteFromStore(LEARNING_LOG_STORE, id);

export const getAllGoals = () => getAllFromStore(GOALS_STORE);
export const upsertGoal = async (goal) => (await putManyInStore(GOALS_STORE, [goal]))[0];
export const upsertGoals = (goals) => putManyInStore(GOALS_STORE, goals);
export const deleteGoal = (id) => deleteFromStore(GOALS_STORE, id);

export const getAllDemandSnapshots = () => getAllFromStore(DEMAND_SNAPSHOTS_STORE);
export const saveDemandSnapshot = async (snapshot) =>
  (await putManyInStore(DEMAND_SNAPSHOTS_STORE, [snapshot]))[0];

