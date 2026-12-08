import {
  ARTICLE_SOURCE_DEFINITIONS,
  DEFAULT_OFFICIAL_RSS_FEEDS,
} from './articleAdapters';
import { mapWithConcurrency } from './articleAdapters/proxyClient';
import { deduplicateAndClusterArticles } from './articleDeduplicator';
import { DEFAULT_RANKING_WEIGHTS, DEFAULT_TAXONOMY, scoreAndRankArticles } from './articleRanker';
import {
  getAllArticles,
  getAllSyncCheckpoints,
  getArticleCount,
  getRecentArticles,
  pruneOldArticles,
  saveSyncCheckpoint,
  upsertArticles,
} from './articlesDB';

const SYNC_LOCK_KEY = { active: false };

export function computeBackoffMs(errorCount) {
  const baseMs = 60 * 1000;
  const exp = Math.min(5, Math.max(0, errorCount - 1));
  const jitter = Math.floor(Math.random() * 15000);
  return baseMs * Math.pow(2, exp) + jitter;
}

export async function runDiscoverySync({
  discoverySettings = {},
  forceAll = false,
  sourceIds = null,
  onProgress = null,
} = {}) {
  if (SYNC_LOCK_KEY.active) {
    return { skipped: true, reason: 'Sync already in progress' };
  }
  SYNC_LOCK_KEY.active = true;

  try {
    const nowMs = Date.now();
    const checkpoints = await getAllSyncCheckpoints();
    const sourceConfigs = discoverySettings.sources || {};
    const customFeeds = discoverySettings.customRssFeeds || [];
    const taxonomy = discoverySettings.taxonomy || DEFAULT_TAXONOMY;
    const weights = discoverySettings.rankingWeights || DEFAULT_RANKING_WEIGHTS;

    const dueSources = ARTICLE_SOURCE_DEFINITIONS.filter((def) => {
      if (Array.isArray(sourceIds) && !sourceIds.includes(def.id)) return false;
      const cfg = sourceConfigs[def.id] || {};
      if (cfg.enabled === false) return false;
      if (forceAll || Array.isArray(sourceIds)) return true;

      const cp = checkpoints[def.id];
      if (!cp?.nextRun) return true;
      return Date.parse(cp.nextRun) <= nowMs;
    });

    const collectedArticles = [];
    const updatedCheckpoints = { ...checkpoints };

    // Bounded concurrency: max 3 sources at once
    await mapWithConcurrency(dueSources, 3, async (def) => {
      const cfg = sourceConfigs[def.id] || {};
      const intervalMin = Math.max(
        5,
        Number(cfg.intervalMinutes) || def.defaultIntervalMinutes
      );
      const prevCp = checkpoints[def.id] || {
        sourceId: def.id,
        name: def.name,
        articlesCollected: 0,
        requestCount: 0,
        errorCount: 0,
        status: 'idle',
      };

      const attemptIso = new Date().toISOString();
      try {
        const res =
          def.id === 'official_rss'
            ? await def.fetcher({
                feeds: DEFAULT_OFFICIAL_RSS_FEEDS,
                customFeeds,
                feedHttpCache: prevCp.feedHttpCache || {},
              })
            : await def.fetcher();

        const batch = res?.articles || [];
        collectedArticles.push(...batch);

        const nextCp = {
          ...prevCp,
          sourceId: def.id,
          name: def.name,
          lastAttempt: attemptIso,
          lastSuccess: new Date().toISOString(),
          articlesCollected: (prevCp.articlesCollected || 0) + batch.length,
          lastBatchCount: batch.length,
          requestCount: (prevCp.requestCount || 0) + 1,
          errorCount: 0,
          lastError: null,
          status: 'healthy',
          nextRun: new Date(Date.now() + intervalMin * 60000).toISOString(),
          feedHttpCache: res?.feedHttpCache || prevCp.feedHttpCache || {},
        };
        updatedCheckpoints[def.id] = nextCp;
        await saveSyncCheckpoint(nextCp);
        onProgress?.(def.id, nextCp);
      } catch (err) {
        const nextErrCount = (prevCp.errorCount || 0) + 1;
        const nextCp = {
          ...prevCp,
          sourceId: def.id,
          name: def.name,
          lastAttempt: attemptIso,
          requestCount: (prevCp.requestCount || 0) + 1,
          errorCount: nextErrCount,
          lastError: err?.message || 'Sync failed',
          status: 'error',
          nextRun: new Date(Date.now() + computeBackoffMs(nextErrCount)).toISOString(),
        };
        updatedCheckpoints[def.id] = nextCp;
        await saveSyncCheckpoint(nextCp);
        onProgress?.(def.id, nextCp);
      }
    });

    const existing = await getAllArticles();
    const { articles: clustered } = deduplicateAndClusterArticles(
      collectedArticles,
      existing
    );
    const ranked = scoreAndRankArticles(clustered, { taxonomy, weights });
    await upsertArticles(ranked);
    await pruneOldArticles({ maxAgeDays: 30, maxCount: 5000 });

    const [finalArticles, totalArticleCount] = await Promise.all([
      getRecentArticles({ limit: 350 }),
      getArticleCount(),
    ]);
    return {
      skipped: false,
      articles: finalArticles,
      totalArticleCount,
      checkpoints: updatedCheckpoints,
      collectedThisRun: collectedArticles.length,
    };
  } finally {
    SYNC_LOCK_KEY.active = false;
  }
}
