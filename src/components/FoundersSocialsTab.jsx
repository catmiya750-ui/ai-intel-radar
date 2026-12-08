import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Twitter,
  ExternalLink,
  Settings,
  Bookmark,
  Calendar,
  Loader2,
  Flame,
  MessageSquare,
  RefreshCw,
  Clock,
  Heart,
  Repeat2,
  AlertTriangle,
  LayoutGrid,
  List,
  Sparkles,
} from 'lucide-react';
import { formatPublishedDate } from '../utils/dataFetcher';
import {
  buildDemoTweetsByHandle,
  calculateQuotaBudget,
  getNextRefreshCountdown,
  resolveActiveProvider,
} from '../utils/xProviderManager';
import { filterAiTweets } from '../utils/aiTweetFilter';
import { X_HANDLE_CATEGORIES } from '../constants/settings';
import { generateEasySummary, loadEasySummaryCache } from '../utils/easySummarizer';
import DensityToggle from './DensityToggle';
import EmptyStateCard from './EmptyStateCard';
import VerifiedFactBadge from './VerifiedFactBadge';
import EasySummaryBox from './EasySummaryBox';
import { scorePrimaryItem } from '../utils/factVerifier';

function ProgressBar({ label, used, limit, colorClass = 'bg-cyan-400' }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--muted)] font-medium">{label}</span>
        <span className="text-[var(--text)] font-semibold">
          {used} / {limit}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function FoundersSocialsTab({
  items,
  isLoading,
  xListUrl,
  xProviders,
  xRuntime,
  isRefreshingX,
  onForceRefreshX,
  density,
  onChangeDensity,
  settings,
  hallucinationEnabled = true,
  searchQuery,
  bookmarkedUrls,
  onToggleBookmark,
  onOpenSettings,
}) {
  const [sourceFilter, setSourceFilter] = useState('All');
  const [handleCategory, setHandleCategory] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [xViewMode, setXViewMode] = useState('grouped'); // 'grouped' | 'latest'
  const [confirmForceWarning, setConfirmForceWarning] = useState(false);
  const [expandedTweetIds, setExpandedTweetIds] = useState(() => new Set());
  const [easySummaries, setEasySummaries] = useState({});
  const [loadingSummaryIds, setLoadingSummaryIds] = useState(() => new Set());

  const autoCollapseLongTweets =
    settings?.uiPreferences?.autoCollapseLongTweets !== false;

  const toggleTweetExpand = (id) => {
    setExpandedTweetIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleEasySummary = async (item) => {
    const key = item.id || item.url;
    if (easySummaries[key]) {
      setEasySummaries((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    const cached = loadEasySummaryCache(item);
    if (cached) {
      setEasySummaries((prev) => ({ ...prev, [key]: cached }));
      return;
    }
    setLoadingSummaryIds((prev) => new Set(prev).add(key));
    try {
      const res = await generateEasySummary(item, settings);
      setEasySummaries((prev) => ({ ...prev, [key]: res }));
    } finally {
      setLoadingSummaryIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };
  const [countdownText, setCountdownText] = useState(() =>
    getNextRefreshCountdown(xRuntime?.lastFetchedAt).text
  );
  const embedRef = useRef(null);

  // Live 5-hour countdown ticker
  useEffect(() => {
    const update = () => {
      setCountdownText(getNextRefreshCountdown(xRuntime?.lastFetchedAt).text);
    };
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, [xRuntime?.lastFetchedAt]);

  // Existing X List Embed loader (preserved)
  useEffect(() => {
    if (!xListUrl || !embedRef.current) return;

    const existingScript = document.querySelector(
      'script[src="https://platform.twitter.com/widgets.js"]'
    );

    if (window.twttr?.widgets) {
      window.twttr.widgets.load(embedRef.current);
      return;
    }

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://platform.twitter.com/widgets.js';
      script.async = true;
      script.charset = 'utf-8';
      script.onload = () => {
        if (window.twttr?.widgets && embedRef.current) {
          window.twttr.widgets.load(embedRef.current);
        }
      };
      document.body.appendChild(script);
    }
  }, [xListUrl]);

  const budget = useMemo(() => calculateQuotaBudget(xProviders), [xProviders]);
  const providerStatus = useMemo(
    () => resolveActiveProvider(xRuntime || {}, xProviders),
    [xRuntime, xProviders]
  );

  const accountList = useMemo(
    () => xProviders?.accounts || xProviders?.handles || [],
    [xProviders?.accounts, xProviders?.handles]
  );

  const effectiveTweetsByHandle = useMemo(() => {
    if (providerStatus.mode === 'demo') {
      return buildDemoTweetsByHandle(accountList);
    }
    return xRuntime?.tweetsByHandle || {};
  }, [providerStatus.mode, accountList, xRuntime?.tweetsByHandle]);

  const strictAiFilter = xProviders?.strictAiFilter !== false;
  const customAiKeywords = xProviders?.customAiKeywords || '';

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accountList.filter((entry) => {
      if (handleCategory !== 'All' && entry.category !== handleCategory) {
        return false;
      }
      if (!q) return true;
      const tweets = effectiveTweetsByHandle[entry.handle] || [];
      return (
        entry.name?.toLowerCase().includes(q) ||
        entry.handle.toLowerCase().includes(q) ||
        entry.role?.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        tweets.some((t) => t.text?.toLowerCase().includes(q))
      );
    });
  }, [accountList, handleCategory, searchQuery, effectiveTweetsByHandle]);

  const displayHiddenCount = useMemo(() => {
    let totalHidden = xRuntime?.hiddenJunkCount || 0;
    if (strictAiFilter) {
      for (const entry of accountList) {
        const raw = effectiveTweetsByHandle[entry.handle] || [];
        const { hiddenCount } = filterAiTweets(raw, {
          strict: true,
          customKeywords: customAiKeywords,
        });
        totalHidden += hiddenCount;
      }
    }
    return totalHidden;
  }, [
    xRuntime?.hiddenJunkCount,
    strictAiFilter,
    customAiKeywords,
    accountList,
    effectiveTweetsByHandle,
  ]);

  const flatLatestTweets = useMemo(() => {
    const all = [];
    for (const entry of filteredAccounts) {
      const raw = effectiveTweetsByHandle[entry.handle] || [];
      const { kept } = filterAiTweets(raw, {
        strict: strictAiFilter,
        customKeywords: customAiKeywords,
      });
      for (const tweet of kept) {
        all.push({
          ...tweet,
          name: entry.name,
          role: entry.role,
          category: entry.category,
        });
      }
    }
    return all.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [filteredAccounts, effectiveTweetsByHandle, strictAiFilter, customAiKeywords]);

  const verifiedHandlesSet = useMemo(
    () => new Set(accountList.map((a) => a.handle.replace(/^@/, '').toLowerCase())),
    [accountList]
  );

  const filteredBuilderItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .map((item) => ({ ...item, ...scorePrimaryItem(item, verifiedHandlesSet) }))
      .filter((item) => {
        if (verifiedOnly && item.factScore < 90) return false;
        if (sourceFilter === 'Builders' && item.source === 'Hacker News') {
          return false;
        }
        if (sourceFilter === 'Hacker News' && item.source !== 'Hacker News') {
          return false;
        }
        if (!q) return true;
        return (
          item.title?.toLowerCase().includes(q) ||
          item.source?.toLowerCase().includes(q) ||
          item.excerpt?.toLowerCase().includes(q)
        );
      });
  }, [items, sourceFilter, verifiedOnly, searchQuery, verifiedHandlesSet]);

  const handleForceRefreshClick = () => {
    if (
      providerStatus.mode === 'live' &&
      (xRuntime?.usedToday || 0) >= budget.dailyCreditCap &&
      !confirmForceWarning
    ) {
      setConfirmForceWarning(true);
      return;
    }
    setConfirmForceWarning(false);
    onForceRefreshX();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-100">
                Founders &amp; Socials
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-sky-300 border border-slate-700">
                {filteredAccounts.length} X Leaders · {filteredBuilderItems.length} Builder Signals
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Dual-provider X feed (past 3 tweets per leader), X List timeline, Substacks, and Hacker News AI stories.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setVerifiedOnly((prev) => !prev)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
              verifiedOnly
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ✓ Verified Only (90%+)
          </button>
          <DensityToggle density={density} onChange={onChangeDensity} />
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 cursor-pointer shrink-0"
          >
            <Settings className="h-3.5 w-3.5 text-zinc-400" />
            X API &amp; Handles
          </button>
        </div>
      </div>

      {/* Top API Quota & Status Bar */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800/90 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
                providerStatus.mode === 'live' && !providerStatus.isFailover
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : providerStatus.mode === 'live' && providerStatus.isFailover
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  : providerStatus.mode === 'paused'
                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                  : 'bg-sky-500/10 text-sky-300 border-sky-500/30'
              }`}
            >
              <Twitter className="h-3.5 w-3.5" />
              {providerStatus.label}
            </span>

            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {countdownText}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                strictAiFilter
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {strictAiFilter
                ? `AI-Only Filter: ON (${displayHiddenCount} off-topic posts hidden · 0 AI credits used)`
                : 'AI-Only Filter: OFF'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleForceRefreshClick}
              disabled={isRefreshingX || providerStatus.mode === 'paused'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 border border-sky-500/35 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingX ? 'animate-spin' : ''}`} />
              {isRefreshingX ? 'Fetching Tweets...' : 'Force Refresh Now'}
            </button>
          </div>
        </div>

        {confirmForceWarning && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                Today&apos;s daily budget ({budget.dailyCreditCap} credits) is already reached. Force refreshing may consume extra monthly quota.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmForceWarning(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmForceWarning(false);
                  onForceRefreshX();
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 cursor-pointer"
              >
                Confirm Refresh
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ProgressBar
            label="Bright Data (Monthly)"
            used={xRuntime?.usage?.brightdata || 0}
            limit={budget.bdLimit}
            colorClass="bg-cyan-400"
          />
          <ProgressBar
            label="Weir (Monthly)"
            used={xRuntime?.usage?.weir || 0}
            limit={budget.weirLimit}
            colorClass="bg-indigo-400"
          />
          <ProgressBar
            label="Today's Daily Cap"
            used={xRuntime?.usedToday || 0}
            limit={budget.dailyCreditCap}
            colorClass="bg-emerald-400"
          />
        </div>

        {providerStatus.mode === 'demo' ? (
          <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200">
            <span>
              <strong>Demo Mode:</strong> Showing sample past-3-tweets per leader. Add your Bright Data or Weir API key in Settings &rarr; Section D for live tweets.
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-sky-300 font-semibold hover:underline cursor-pointer"
            >
              Add Keys &rarr;
            </button>
          </div>
        ) : xRuntime?.lastStatusMessage ? (
          <div
            className={`rounded-xl border px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
              /error|failed|exhausted|queued/i.test(xRuntime.lastStatusMessage)
                ? 'bg-rose-500/10 border-rose-500/25 text-rose-200'
                : 'bg-slate-950/70 border-slate-800 text-slate-300'
            }`}
          >
            <span className="truncate">{xRuntime.lastStatusMessage}</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-cyan-300 font-semibold hover:underline cursor-pointer shrink-0"
            >
              Check Keys &rarr;
            </button>
          </div>
        ) : null}
      </section>

      {/* Dual-API X Feed (Past 3 Tweets per Leader + Latest New Tweets) */}
      <section className="space-y-4">
        <div className="sticky top-16 z-10 backdrop-blur-md bg-zinc-950/85 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...X_HANDLE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setHandleCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  handleCategory === cat
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* View Toggle */}
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setXViewMode('grouped')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                xViewMode === 'grouped'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grouped (Past 3 Tweets)
            </button>
            <button
              type="button"
              onClick={() => setXViewMode('latest')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                xViewMode === 'latest'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Latest New Tweets
            </button>
          </div>
        </div>

        {density === 'compact' ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/80 overflow-hidden">
            {filteredAccounts.length === 0 ? (
              <div className="p-6">
                <EmptyStateCard
                  icon={Users}
                  title="No matching X leaders"
                  description="Try clearing your search filter or switching category tabs."
                />
              </div>
            ) : (
              filteredAccounts.map((entry) => {
                const rawTweets = effectiveTweetsByHandle[entry.handle] || [];
                const { kept } = filterAiTweets(rawTweets, {
                  strict: strictAiFilter,
                  customKeywords: customAiKeywords,
                });
                const latest = kept[0];
                return (
                  <div
                    key={entry.handle}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-900 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-semibold text-zinc-100 truncate w-36 shrink-0">
                        {entry.name || entry.handle}
                      </span>
                      <span className="text-xs text-zinc-400 truncate w-28 shrink-0 hidden sm:inline">
                        {entry.handle}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 shrink-0 hidden md:inline">
                        {entry.category}
                      </span>
                      <span className="text-xs text-zinc-400 truncate">
                        {latest ? latest.text : entry.role}
                      </span>
                    </div>
                    <a
                      href={latest?.url || `https://x.com/${entry.handle.replace(/^@/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-zinc-300 hover:text-white shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                );
              })
            )}
          </div>
        ) : xViewMode === 'grouped' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAccounts.map((entry, idx) => {
              const rawTweets = effectiveTweetsByHandle[entry.handle] || [];
              const { kept } = filterAiTweets(rawTweets, {
                strict: strictAiFilter,
                customKeywords: customAiKeywords,
              });
              const tweets = kept.slice(0, 3);
              return (
                <div
                  key={entry.handle}
                  className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 space-y-3 flex flex-col transition-colors ${
                    idx >= 6 ? 'deferred-card' : ''
                  }`}
                >
                  <div className="space-y-1.5 pb-2.5 border-b border-slate-800/80">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {entry.name || entry.handle}
                        </div>
                        <div className="text-xs text-sky-400 font-medium truncate">
                          {entry.handle}
                        </div>
                      </div>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-sky-300 border border-slate-700 shrink-0">
                        {entry.category}
                      </span>
                    </div>
                    {entry.role && (
                      <p className="text-[11px] text-slate-400 leading-snug">
                        {entry.role}
                      </p>
                    )}
                  </div>

                  {tweets.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      No cached tweets yet for {entry.handle}.
                    </p>
                  ) : (
                    <div className="space-y-2.5 flex-1">
                      {tweets.map((tweet) => {
                        const isNew =
                          tweet.cycleId &&
                          (tweet.cycleId === xRuntime?.latestCycleId ||
                            tweet.cycleId === 'demo-latest');
                        const bookmarkPayload = {
                          id: tweet.id,
                          title: `${entry.handle}: ${tweet.text.slice(0, 90)}`,
                          url: tweet.url,
                          source: `X (${entry.handle})`,
                          publishedAt: tweet.createdAt,
                          timestamp: tweet.timestamp,
                        };
                        const isBookmarked = bookmarkedUrls.has(tweet.url);

                        return (
                          <div
                            key={tweet.id}
                            className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] text-slate-500">
                                {formatPublishedDate(tweet.createdAt, tweet.timestamp)}
                              </span>
                              {isNew && (
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                  NEW
                                </span>
                              )}
                            </div>

                            <p
                              className={`text-xs text-slate-300 leading-relaxed ${
                                autoCollapseLongTweets &&
                                tweet.text.length > 240 &&
                                !expandedTweetIds.has(tweet.id)
                                  ? 'line-clamp-3'
                                  : ''
                              }`}
                            >
                              {tweet.text}
                            </p>

                            <div className="flex flex-wrap items-center gap-2">
                              {autoCollapseLongTweets && tweet.text.length > 240 && (
                                <button
                                  type="button"
                                  onClick={() => toggleTweetExpand(tweet.id)}
                                  className="text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                                >
                                  {expandedTweetIds.has(tweet.id)
                                    ? 'Collapse Tweet'
                                    : 'Read Full Tweet'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEasySummary(tweet)}
                                disabled={loadingSummaryIds.has(tweet.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                              >
                                {loadingSummaryIds.has(tweet.id) ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3" />
                                )}
                                Easy Summary
                              </button>
                            </div>

                            {easySummaries[tweet.id] && (
                              <EasySummaryBox
                                summary={easySummaries[tweet.id]}
                                originalText={tweet.text}
                                hallucinationEnabled={hallucinationEnabled}
                                onClose={() =>
                                  setEasySummaries((prev) => {
                                    const next = { ...prev };
                                    delete next[tweet.id];
                                    return next;
                                  })
                                }
                              />
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                              <div className="flex items-center gap-2.5">
                                <span className="inline-flex items-center gap-1">
                                  <Heart className="h-3 w-3" />
                                  {tweet.likes}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Repeat2 className="h-3 w-3" />
                                  {tweet.retweets}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onToggleBookmark(bookmarkPayload)}
                                  className={`cursor-pointer ${
                                    isBookmarked
                                      ? 'text-amber-300'
                                      : 'text-slate-500 hover:text-slate-300'
                                  }`}
                                  aria-label="Bookmark tweet"
                                >
                                  <Bookmark
                                    className={`h-3.5 w-3.5 ${
                                      isBookmarked ? 'fill-amber-300' : ''
                                    }`}
                                  />
                                </button>
                                <a
                                  href={tweet.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sky-400 hover:text-sky-300"
                                  aria-label="Open on X"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {flatLatestTweets.slice(0, 24).map((tweet) => {
              const isNew =
                tweet.cycleId &&
                (tweet.cycleId === xRuntime?.latestCycleId ||
                  tweet.cycleId === 'demo-latest');
              const bookmarkPayload = {
                id: tweet.id,
                title: `${tweet.handle}: ${tweet.text.slice(0, 90)}`,
                url: tweet.url,
                source: `X (${tweet.handle})`,
                publishedAt: tweet.createdAt,
                timestamp: tweet.timestamp,
              };
              const isBookmarked = bookmarkedUrls.has(tweet.url);

              return (
                <article
                  key={tweet.id}
                  className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-100">
                          {tweet.name || tweet.handle}
                        </span>
                        <span className="text-[11px] text-sky-400">{tweet.handle}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-sky-300">
                          {tweet.category}
                        </span>
                        {isNew && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            NEW
                          </span>
                        )}
                      </div>
                      {tweet.role && (
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {tweet.role}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatPublishedDate(tweet.createdAt, tweet.timestamp)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{tweet.text}</p>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70 text-[11px] text-slate-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3" />
                        {tweet.likes}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Repeat2 className="h-3 w-3" />
                        {tweet.retweets}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(bookmarkPayload)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          isBookmarked ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`}
                        />
                        {isBookmarked ? 'Saved' : 'Save'}
                      </button>
                      <a
                        href={tweet.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                      >
                        X <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Existing Split 2-Column Layout: X List Embed (Left) + Builder RSS/Substack/HN (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2">
        {/* Left Column: Embedded X (Twitter) List */}
        <section className="lg:col-span-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Twitter className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                X (Twitter) List Timeline
              </h2>
            </div>
            {xListUrl && (
              <a
                href={xListUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                Open
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {xListUrl ? (
            <div
              ref={embedRef}
              className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 min-h-[460px] max-h-[680px] overflow-y-auto"
            >
              <a
                className="twitter-timeline text-xs text-sky-400 hover:underline"
                data-theme="dark"
                data-height="600"
                data-chrome="noheader nofooter noborders transparent"
                href={xListUrl}
              >
                Loading X List timeline ({xListUrl})...
              </a>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-950/70 border border-dashed border-slate-800 p-6 space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-200">
                  Connect Your Curated X List
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Keep up with AI founders and researchers without algorithmic noise by embedding a public X List.
                </p>
              </div>

              <ol className="space-y-2 text-xs text-slate-400 list-decimal list-inside">
                <li>Create or open a public List on X (e.g. AI Founders &amp; Researchers).</li>
                <li>
                  Copy its URL (format:{' '}
                  <code className="text-slate-300">https://x.com/i/lists/...</code>).
                </li>
                <li>Paste it into Settings &rarr; Section C.</li>
              </ol>

              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 px-4 py-2 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                Set X List URL in Settings
              </button>
            </div>
          )}
        </section>

        {/* Right Column: Substack / Builder Blogs / Hacker News Feed */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              Builders, Substacks &amp; Hacker News
            </h2>

            <div className="flex items-center gap-1.5">
              {['All', 'Builders', 'Hacker News'].map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setSourceFilter(filter)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                    sourceFilter === filter
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {isLoading && items.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
              <span className="text-sm">Fetching builder blogs &amp; Hacker News AI stories...</span>
            </div>
          ) : filteredBuilderItems.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-8 text-center text-xs text-slate-500">
              No builder or Hacker News items match your current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBuilderItems.map((item) => {
                const isBookmarked = bookmarkedUrls.has(item.url);
                const isHN = item.source === 'Hacker News';

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-slate-900/60 hover:bg-slate-900/85 border border-slate-800/90 p-4 space-y-2.5 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          isHN
                            ? 'bg-orange-500/10 text-orange-300 border-orange-500/25'
                            : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                        }`}
                      >
                        {item.source}
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="h-3 w-3" />
                          {formatPublishedDate(item.publishedAt, item.timestamp)}
                        </span>
                        <VerifiedFactBadge
                          score={item.factScore}
                          breakdown={item.factBreakdown}
                          enabled={hallucinationEnabled}
                        />
                      </div>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-cyan-300 transition-colors"
                      >
                        {item.title}
                      </a>
                    </h3>

                    {item.excerpt && (
                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                        {item.excerpt}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(item)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                          isBookmarked
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Bookmark
                          className={`h-3 w-3 ${isBookmarked ? 'fill-amber-300' : ''}`}
                        />
                        {isBookmarked ? 'Saved' : 'Bookmark'}
                      </button>

                      <div className="flex items-center gap-3">
                        {item.hnUrl && (
                          <a
                            href={item.hnUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            HN Thread
                          </a>
                        )}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                        >
                          Open
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
