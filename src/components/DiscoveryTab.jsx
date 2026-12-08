import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  RefreshCw,
  Settings,
  ExternalLink,
  Bookmark,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  MessageSquare,
  ThumbsUp,
  Flame,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { ARTICLE_SOURCE_DEFINITIONS } from '../services/articleAdapters';
import { applyPublisherDampening } from '../services/articleRanker';
import { COPY, TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';
import {
  generateEasySummary,
  loadEasySummaryCache,
} from '../utils/easySummarizer';
import EasySummaryBox from './EasySummaryBox';
import VerifiedFactBadge from './VerifiedFactBadge';
import WatchlistBar from './WatchlistBar';
import StoryTimelineDrawer from './StoryTimelineDrawer';
import { CardSkeleton } from './ui/Skeleton';
import EmptyState from './ui/EmptyState';
import { getItemWatchlistHits } from '../utils/watchlist';
import { extractMentionedCompanies } from '../utils/companyMatcher';

const SUB_TABS = [
  { id: 'all', label: 'All Articles' },
  { id: 'trending', label: 'Trending' },
  { id: 'latest', label: 'Latest' },
  { id: 'technology', label: 'Technology' },
  { id: 'business', label: 'Business' },
  { id: 'research', label: 'Research Papers' },
  { id: 'bookmarks', label: 'Bookmarks' },
];

const SOURCE_TYPE_OPTIONS = [
  'All',
  'Primary Source',
  'Independent Reporting',
  'Research Preprint',
  'Community Opinion',
  'Unverified',
];

const PAGE_SIZE = 25;

function formatRelativeTime(iso) {
  const ms = Date.parse(iso || '');
  if (Number.isNaN(ms)) return 'Unknown time';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function sourceTypeBadgeClass(sourceType) {
  switch (sourceType) {
    case 'Primary Source':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    case 'Independent Reporting':
      return 'bg-zinc-800 text-zinc-200 border-zinc-700';
    case 'Research Preprint':
      return 'bg-violet-500/10 text-violet-300 border-violet-500/30';
    case 'Community Opinion':
      return 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    default:
      return 'bg-zinc-900 text-zinc-400 border-zinc-800';
  }
}

export default function DiscoveryTab({
  articles = [],
  totalArticleCount,
  checkpoints = {},
  isSyncing = false,
  isInitialLoading = false,
  onSyncNow,
  settings,
  density = 'cards',
  onChangeDensity,
  searchQuery = '',
  bookmarkedUrls = new Set(),
  onToggleBookmark,
  onOpenArticle,
  onOpenSettings,
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onSelectCompany,
}) {
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [subTab, setSubTab] = useState('all');
  const [localQuery, setLocalQuery] = useState('');
  const [debouncedLocalQuery, setDebouncedLocalQuery] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedLocalQuery(localQuery), 200);
    return () => clearTimeout(t);
  }, [localQuery]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPublisher, setSelectedPublisher] = useState('All');
  const [selectedSource, setSelectedSource] = useState('All');
  const [dateRange, setDateRange] = useState('all');
  const [minTrending, setMinTrending] = useState(0);
  const [sourceTypeFilter, setSourceTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('trending');
  const [page, setPage] = useState(1);

  const [expandedClusterIds, setExpandedClusterIds] = useState(() => new Set());
  const [timelineCluster, setTimelineCluster] = useState(null);
  const [summaryMap, setSummaryMap] = useState({});
  const [loadingSummaryIds, setLoadingSummaryIds] = useState(() => new Set());

  const articlesById = useMemo(
    () => new Map(articles.map((a) => [a.id, a])),
    [articles]
  );

  const kpis = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    let collectedToday = 0;
    let trendingCount = 0;
    let techCount = 0;
    let bizCount = 0;

    for (const a of articles) {
      const colMs = Date.parse(a.collectedAt || a.publishedAt || 0);
      if (!Number.isNaN(colMs) && colMs >= todayMs) collectedToday += 1;
      if ((a.scores?.trending || 0) >= 65) trendingCount += 1;
      if (a.domainGroup === 'Technology' || a.domainGroup === 'Both') techCount += 1;
      if (a.domainGroup === 'Business' || a.domainGroup === 'Both') bizCount += 1;
    }

    const cpValues = Object.values(checkpoints || {});
    const failedSources = cpValues.filter((c) => c.status === 'error');
    const activeSources = ARTICLE_SOURCE_DEFINITIONS.filter(
      (d) => settings?.discovery?.sources?.[d.id]?.enabled !== false
    ).length;

    const latestSuccessMs = cpValues.reduce((max, c) => {
      const ms = Date.parse(c.lastSuccess || 0);
      return !Number.isNaN(ms) && ms > max ? ms : max;
    }, 0);

    return {
      totalCollected:
        typeof totalArticleCount === 'number' && totalArticleCount > articles.length
          ? totalArticleCount
          : articles.length,
      collectedToday,
      trendingCount,
      techCount,
      bizCount,
      activeSources,
      failedSources,
      lastSyncLabel: latestSuccessMs
        ? formatRelativeTime(new Date(latestSuccessMs).toISOString())
        : 'Not synced',
    };
  }, [articles, totalArticleCount, checkpoints, settings?.discovery?.sources]);

  const filterOptions = useMemo(() => {
    const cats = new Set();
    const pubs = new Set();
    for (const a of articles) {
      for (const c of a.categories || []) cats.add(c);
      if (a.publisher) pubs.add(a.publisher);
    }
    return {
      categories: ['All', ...Array.from(cats).sort()],
      publishers: ['All', ...Array.from(pubs).sort()],
    };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = `${searchQuery} ${debouncedLocalQuery}`.trim().toLowerCase();
    const nowMs = Date.now();
    const rangeMs =
      dateRange === '24h'
        ? 24 * 3600 * 1000
        : dateRange === '7d'
          ? 7 * 24 * 3600 * 1000
          : dateRange === '30d'
            ? 30 * 24 * 3600 * 1000
            : null;

    const list = articles.filter((a) => {
      if (subTab === 'trending' && (a.scores?.trending || 0) < 60) return false;
      if (
        subTab === 'technology' &&
        a.domainGroup !== 'Technology' &&
        a.domainGroup !== 'Both'
      ) {
        return false;
      }
      if (
        subTab === 'business' &&
        a.domainGroup !== 'Business' &&
        a.domainGroup !== 'Both'
      ) {
        return false;
      }
      if (
        subTab === 'research' &&
        a.sourceType !== 'Research Preprint' &&
        a.discoverySource !== 'arxiv'
      ) {
        return false;
      }
      if (subTab === 'bookmarks' && !bookmarkedUrls.has(a.url)) return false;

      if (selectedCategory !== 'All' && !(a.categories || []).includes(selectedCategory)) {
        return false;
      }
      if (selectedPublisher !== 'All' && a.publisher !== selectedPublisher) {
        return false;
      }
      if (selectedSource !== 'All' && a.discoverySource !== selectedSource) {
        return false;
      }
      if (sourceTypeFilter !== 'All' && a.sourceType !== sourceTypeFilter) {
        return false;
      }
      if ((a.scores?.trending || 0) < minTrending) return false;

      if (rangeMs) {
        const pubMs = Date.parse(a.publishedAt || 0);
        if (Number.isNaN(pubMs) || nowMs - pubMs > rangeMs) return false;
      }

      if (q) {
        const hay = `${a.title || ''} ${a.description || ''} ${a.publisher || ''} ${(
          a.categories || []
        ).join(' ')} ${(a.keywords || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (watchlistOnly && watchlist.length > 0) {
        if (getItemWatchlistHits(a, watchlist).length === 0) return false;
      }

      return true;
    });

    const effectiveSort = subTab === 'latest' ? 'newest' : sortBy;

    if (effectiveSort === 'newest') {
      return [...list].sort(
        (a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0)
      );
    }
    if (effectiveSort === 'relevance') {
      return [...list].sort(
        (a, b) => (b.scores?.relevance || 0) - (a.scores?.relevance || 0)
      );
    }
    if (effectiveSort === 'popular') {
      return [...list].sort(
        (a, b) => (b.scores?.popularity || 0) - (a.scores?.popularity || 0)
      );
    }

    return applyPublisherDampening(
      [...list].sort((a, b) => (b.scores?.trending || 0) - (a.scores?.trending || 0))
    );
  }, [
    articles,
    subTab,
    searchQuery,
    localQuery,
    selectedCategory,
    selectedPublisher,
    selectedSource,
    dateRange,
    minTrending,
    sourceTypeFilter,
    sortBy,
    bookmarkedUrls,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageArticles = useMemo(
    () =>
      filteredArticles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredArticles, safePage]
  );

  const toggleCluster = (id) => {
    setExpandedClusterIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleEasySummary = async (article) => {
    if (summaryMap[article.id]) {
      setSummaryMap((prev) => {
        const next = { ...prev };
        delete next[article.id];
        return next;
      });
      return;
    }

    const payload = {
      id: article.id,
      url: article.url,
      title: article.title,
      excerpt: article.description || '',
    };
    const cached = loadEasySummaryCache(payload);
    if (cached) {
      setSummaryMap((prev) => ({ ...prev, [article.id]: cached }));
      return;
    }

    setLoadingSummaryIds((prev) => new Set(prev).add(article.id));
    try {
      const summary = await generateEasySummary(payload, settings);
      setSummaryMap((prev) => ({ ...prev, [article.id]: summary }));
    } finally {
      setLoadingSummaryIds((prev) => {
        const next = new Set(prev);
        next.delete(article.id);
        return next;
      });
    }
  };

  const hallucinationEnabled = settings?.hallucinationOptimizer?.enabled !== false;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-800 border border-zinc-700 text-emerald-400">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-zinc-100">
              {COPY.exploreNews}
            </h1>
            <p className="text-sm text-zinc-400 mt-0.5 leading-relaxed">
              Free real-time tech &amp; business articles from 7 sources, grouped by story.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="inline-flex rounded-lg bg-zinc-950 border border-zinc-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeDensity?.('cards')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${density === 'cards'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
                }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {COPY.densityComfortable}
            </button>
            <button
              type="button"
              onClick={() => onChangeDensity?.('compact')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${density === 'compact'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
                }`}
            >
              <List className="h-3.5 w-3.5" />
              {COPY.densityCompact}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Sources &amp; Weights
          </button>

          <button
            type="button"
            onClick={() => onSyncNow?.(true)}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Updating...' : COPY.updateNow}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Total Collected', value: kpis.totalCollected },
          { label: 'Collected Today', value: kpis.collectedToday },
          { label: 'Trending (≥65)', value: kpis.trendingCount, accent: 'text-emerald-400' },
          {
            label: 'Tech vs Business',
            value: `${kpis.techCount} / ${kpis.bizCount}`,
          },
          {
            label: 'Sources Active',
            value: `${kpis.activeSources} / ${kpis.activeSources + kpis.failedSources.length}`,
            accent: 'text-zinc-100',
          },
          { label: 'Last Sync', value: kpis.lastSyncLabel },
        ].map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl bg-zinc-900/90 border border-zinc-800/80 px-3.5 py-3 min-h-[72px] flex flex-col justify-between"
          >
            <div className="text-[11px] font-medium text-zinc-400">{tile.label}</div>
            <div
              className={`text-lg font-bold tabular-nums mt-1 ${tile.accent || 'text-zinc-100'
                }`}
            >
              {tile.value}
            </div>
          </div>
        ))}
      </div>

      {/* Only show inline feed error card if ALL sources failed and 0 cached articles exist */}
      {kpis.activeSources === 0 && kpis.failedSources.length > 0 && articles.length === 0 && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            <span className="truncate">
              All news sources are currently unreachable and no cached articles exist.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-xs font-semibold text-rose-300 hover:text-rose-100 underline shrink-0 cursor-pointer"
          >
            View Logs
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium border transition-colors shrink-0 cursor-pointer ${subTab === t.id
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sticky Filter & Sort Bar */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-zinc-950/85 border-b border-zinc-800/80 py-3 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter title, publisher, keywords..."
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500"
          />

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            {filterOptions.categories.map((cat) => (
              <option key={cat} value={cat}>
                Category: {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedPublisher}
            onChange={(e) => {
              setSelectedPublisher(e.target.value);
              setPage(1);
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            {filterOptions.publishers.map((pub) => (
              <option key={pub} value={pub}>
                Publisher: {pub}
              </option>
            ))}
          </select>

          <select
            value={selectedSource}
            onChange={(e) => {
              setSelectedSource(e.target.value);
              setPage(1);
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="All">Discovery Source: All</option>
            {ARTICLE_SOURCE_DEFINITIONS.map((def) => (
              <option key={def.id} value={def.id}>
                Source: {def.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value);
                setPage(1);
              }}
              className="rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-200"
            >
              <option value="all">Date: All</option>
              <option value="24h">Last 24h</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>

            <select
              value={sourceTypeFilter}
              onChange={(e) => {
                setSourceTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-200"
            >
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Type: {opt}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1 text-zinc-300">
              <span>Min Score:</span>
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={minTrending}
                onChange={(e) => {
                  setMinTrending(Number(e.target.value));
                  setPage(1);
                }}
                className="w-20 accent-emerald-500"
              />
              <span className="tabular-nums font-semibold text-zinc-100 w-6">
                {minTrending}
              </span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-zinc-400 tabular-nums">
              {filteredArticles.length} matching
            </span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-200"
            >
              <option value="trending">Sort: Trending</option>
              <option value="newest">Sort: Newest</option>
              <option value="relevance">Sort: Most Relevant</option>
              <option value="popular">Sort: Most Popular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Article Feed */}
      {onAddWatchlistTag && (
        <WatchlistBar
          watchlist={watchlist}
          onAddTag={onAddWatchlistTag}
          onRemoveTag={onRemoveWatchlistTag}
          showFilterToggle
          watchlistOnly={watchlistOnly}
          onToggleWatchlistOnly={(next) => {
            setWatchlistOnly(next);
            setPage(1);
          }}
        />
      )}

      {isInitialLoading && articles.length === 0 ? (
        <CardSkeleton count={6} />
      ) : pageArticles.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No articles match the current filters"
          description="Try updating your free sources or relaxing your score, date, or category filters."
          actionLabel={COPY.updateNow}
          onAction={() => onSyncNow?.(true)}
        />
      ) : (
        <div
          className={
            density === 'compact'
              ? 'space-y-2.5'
              : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
          }
        >
          {pageArticles.map((article, idx) => {
            const isBookmarked = bookmarkedUrls.has(article.url);
            const relatedList = (article.relatedArticleIds || [])
              .map((id) => articlesById.get(id))
              .filter(Boolean);
            const clusterOpen = expandedClusterIds.has(article.id);
            const activeSummary = summaryMap[article.id];
            const summaryLoading = loadingSummaryIds.has(article.id);

            return (
              <article
                key={article.id}
                className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 flex flex-col justify-between gap-3 transition-colors ${idx >= 6 ? 'deferred-card' : ''
                  }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${sourceTypeBadgeClass(
                          article.sourceType
                        )}`}
                      >
                        {article.sourceType === 'Primary Source'
                          ? COPY.sourceTypeOfficial
                          : article.sourceType}
                      </span>
                      <span className="text-[11px] font-medium text-zinc-300">
                        {article.publisher || article.discoverySource}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        &middot; {formatRelativeTime(article.publishedAt)}
                      </span>
                      {onSelectCompany &&
                        extractMentionedCompanies(
                          `${article.title || ''} ${article.publisher || ''}`,
                          2
                        ).map((comp) => (
                          <button
                            key={`c-${comp}`}
                            type="button"
                            onClick={() => onSelectCompany(comp)}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 hover:border-cyan-400 text-zinc-200 cursor-pointer"
                          >
                            {comp}
                          </button>
                        ))}
                      {getItemWatchlistHits(article, watchlist).slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent-primary)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          Watching: {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-200 border border-zinc-700">
                        <Flame className="h-3 w-3 text-amber-400" />
                        {COPY.hotRightNow(article.scores?.trending ?? 0)}
                        <InfoTooltip text={TOOLTIPS.trendingScore} />
                      </span>
                      {article.sourceType === 'Primary Source' && (
                        <VerifiedFactBadge
                          score={article.scores?.credibility}
                          breakdown="Heuristic Primary Source domain signal"
                          enabled={hallucinationEnabled}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    {density === 'cards' && article.thumbnailUrl && (
                      <img
                        src={article.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        className="h-16 w-24 rounded-lg object-cover border border-zinc-800 shrink-0 bg-zinc-950"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenArticle?.(article)}
                        className="text-left text-sm font-semibold text-zinc-100 hover:text-cyan-300 leading-snug line-clamp-2 cursor-pointer transition-colors"
                      >
                        {article.title}
                      </button>
                      {density === 'cards' && article.description && (
                        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                          {article.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {article.categories?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {article.categories.slice(0, 4).map((cat) => (
                        <span
                          key={cat}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800/80 text-zinc-300 border border-zinc-700/70"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  )}

                  {activeSummary && (
                    <EasySummaryBox
                      summary={activeSummary}
                      originalText={article.description || article.title}
                      hallucinationEnabled={hallucinationEnabled}
                      onClose={() => handleEasySummary(article)}
                    />
                  )}

                  {clusterOpen && relatedList.length > 0 && (
                    <div className="rounded-lg bg-zinc-950/80 border border-zinc-800 p-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-zinc-300">
                        Related Coverage ({relatedList.length})
                      </div>
                      {relatedList.map((rel) => (
                        <a
                          key={rel.id}
                          href={rel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 hover:text-zinc-100 py-0.5"
                        >
                          <span className="truncate">
                            <strong className="text-zinc-300">
                              {rel.publisher || rel.discoverySource}:
                            </strong>{' '}
                            {rel.title}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/70 flex-wrap text-[11px]">
                  <div className="flex items-center gap-3 text-zinc-400 tabular-nums">
                    {article.popularity?.score !== null && (
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="h-3 w-3" />
                        {article.popularity.score}
                      </span>
                    )}
                    {article.popularity?.reactions !== null && (
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="h-3 w-3" />
                        {article.popularity.reactions}
                      </span>
                    )}
                    {article.popularity?.comments !== null && (
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {article.popularity.comments}
                      </span>
                    )}
                    {relatedList.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTimelineCluster({
                            leadArticle: article,
                            clusterArticles: [article, ...relatedList],
                          })
                        }
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer font-medium"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        <Layers className="h-3 w-3" />
                        {COPY.sameStoryOtherSources(relatedList.length)}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleEasySummary(article)}
                      disabled={summaryLoading}
                      className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/30 px-2 py-1 text-[11px] font-medium text-violet-300 cursor-pointer"
                    >
                      {summaryLoading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      Easy Summary
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onToggleBookmark?.({
                          id: article.id,
                          title: article.title,
                          url: article.url,
                          source: article.publisher || article.discoverySource,
                          publishedAt: article.publishedAt,
                          timestamp: Date.parse(article.publishedAt || '') || Date.now(),
                        })
                      }
                      className={`rounded-md p-1.5 border cursor-pointer ${isBookmarked
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      aria-label="Bookmark article"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>

                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-100"
                    >
                      Read Original
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
          <span className="tabular-nums">
            Page {safePage} of {totalPages} ({filteredArticles.length} articles)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-zinc-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-md bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-zinc-200 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <StoryTimelineDrawer
        isOpen={Boolean(timelineCluster)}
        onClose={() => setTimelineCluster(null)}
        leadArticle={timelineCluster?.leadArticle}
        clusterArticles={timelineCluster?.clusterArticles || []}
        onOpenArticle={onOpenArticle}
      />
    </div>
  );
}
