import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Rocket,
  ExternalLink,
  Settings,
  DollarSign,
  TrendingUp,
  Megaphone,
  PieChart,
  Newspaper,
  Twitter,
  Sparkles,
  Loader2,
  Bookmark,
  Calendar,
  AlertCircle,
  Info,
  RefreshCw,
  Briefcase,
  Search,
  Plus,
  Check,
} from 'lucide-react';
import {
  STARTUP_REGIONS,
  STARTUP_SECTORS,
  STARTUP_STAGES,
  STARTUPS_DIRECTORY,
} from '../constants/startupsDirectory';
import {
  fetchStartupFinancialNews,
  generateStartupBusinessAnalysis,
  getStartupCachedTweets,
  loadCachedStartupBrief,
  loadStartupNewsCache,
} from '../utils/startupDeepDive';
import {
  fetchStartupDiscovery,
  loadDiscoveryCache,
  lookupStartupLive,
} from '../utils/startupDiscovery';
import { fetchCompanyBoardJobs } from '../utils/hiringRadar';
import { formatPublishedDate } from '../utils/dataFetcher';
import EntityDrawer from './EntityDrawer';
import DensityToggle from './DensityToggle';
import EmptyStateCard from './EmptyStateCard';
import VerifiedFactBadge from './VerifiedFactBadge';
import { scorePrimaryItem } from '../utils/factVerifier';
import LiveJobsView from './LiveJobsView';

function statusBadgeClass(status) {
  if (status === 'Profitable') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (status === 'Narrowing Losses') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  if (status === 'High-Growth / Burning') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  return 'bg-zinc-800 text-zinc-300 border-zinc-700';
}

function stageBadgeLabel(stage) {
  if (stage === 'Newly Launching') return '🚀 Newly Launching';
  if (stage === 'Pre-Launch & Seed') return '🌱 Pre-Launch & Seed';
  if (stage === 'Established / Growth') return '🏢 Established / Growth';
  return 'All Stages';
}

const DEEP_TABS = [
  { id: 'funding', label: 'Funding & Investors', icon: DollarSign },
  { id: 'marketing', label: 'Marketing & GTM', icon: Megaphone },
  { id: 'pnl', label: 'Profit & Loss (P&L)', icon: PieChart },
  { id: 'news', label: 'Live News & X Mentions', icon: Newspaper },
];

export default function StartupsTab({
  settings,
  xRuntime,
  density,
  onChangeDensity,
  selectedStartup,
  onSelectStartup,
  searchQuery,
  onSearchChange,
  bookmarkedUrls,
  onToggleBookmark,
  onSaveCustomStartup,
  onAddCustomPortal,
  onOpenSettings,
  defaultSubView = 'directory',
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onOpenArticle,
  onSelectCompany,
}) {
  const [subView, setSubView] = useState(defaultSubView); // 'directory' | 'jobs'
  const [regionFilter, setRegionFilter] = useState('All');
  const [londonOnly, setLondonOnly] = useState(false);
  const [stageFilter, setStageFilter] = useState('All Stages');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'ai' | 'non-ai'
  const [sectorFilter, setSectorFilter] = useState('All Sectors');
  const [localSearch, setLocalSearch] = useState('');

  const [discoveredItems, setDiscoveredItems] = useState(
    () => loadDiscoveryCache()?.items || []
  );
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false);
  const [isLookingUpLive, setIsLookingUpLive] = useState(false);

  const [deepTab, setDeepTab] = useState('funding');
  const [newsState, setNewsState] = useState({ news: [], loading: false });
  const [brief, setBrief] = useState(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState('');
  const [boardJobsCheck, setBoardJobsCheck] = useState(null);

  // Load YC + Product Hunt + Launch HN discovery feed (cached 12 hrs)
  useEffect(() => {
    const cached = loadDiscoveryCache();
    if (cached?.items?.length) {
      setDiscoveredItems(cached.items);
      return;
    }
    let mounted = true;
    setIsLoadingDiscovery(true);
    fetchStartupDiscovery()
      .then((res) => {
        if (mounted && Array.isArray(res?.items)) {
          setDiscoveredItems(res.items);
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingDiscovery(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const allStartups = useMemo(() => {
    const curatedIds = new Set(
      [...STARTUPS_DIRECTORY, ...(settings?.customStartups || [])].map((s) =>
        s.name.toLowerCase()
      )
    );
    const uniqueDiscovered = discoveredItems.filter(
      (d) => !curatedIds.has((d.name || '').toLowerCase())
    );
    return [
      ...STARTUPS_DIRECTORY,
      ...(settings?.customStartups || []),
      ...uniqueDiscovered,
    ];
  }, [settings?.customStartups, discoveredItems]);

  const effectiveQuery = (localSearch || searchQuery).trim();

  const filteredStartups = useMemo(() => {
    const q = effectiveQuery.toLowerCase();
    return allStartups.filter((s) => {
      if (regionFilter !== 'All' && s.country !== regionFilter) return false;
      if (regionFilter === 'UK' && londonOnly && !s.city.toLowerCase().includes('london')) {
        return false;
      }
      if (stageFilter !== 'All Stages' && (s.stage || 'Established / Growth') !== stageFilter) {
        return false;
      }
      if (typeFilter === 'ai' && !s.isAI) return false;
      if (typeFilter === 'non-ai' && s.isAI) return false;
      if (sectorFilter !== 'All Sectors' && s.sector !== sectorFilter) return false;

      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.investors?.some((inv) => inv.toLowerCase().includes(q)) ||
        s.matchKeywords?.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [allStartups, regionFilter, londonOnly, stageFilter, typeFilter, sectorFilter, effectiveQuery]);

  const loadStartupNews = async (startup, forceNews = false) => {
    if (!startup) return;
    setDeepTab('funding');
    setBriefError('');
    setBrief(loadCachedStartupBrief(startup.id));
    setBoardJobsCheck(null);

    // Run lightweight Greenhouse/Lever live jobs check
    const slug = startup.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (slug) {
      fetchCompanyBoardJobs(slug)
        .then((res) => {
          if (res.jobs?.length > 0) {
            setBoardJobsCheck({ provider: res.provider, count: res.jobs.length, slug });
          } else {
            setBoardJobsCheck({ provider: 'None', count: 0, slug });
          }
        })
        .catch(() => {});
    }

    if (startup.isLiveLookup && Array.isArray(startup.liveNews)) {
      setNewsState({ news: startup.liveNews, loading: false });
      return;
    }

    const cached = !forceNews ? loadStartupNewsCache(startup.id) : null;
    if (cached) {
      setNewsState({ news: cached.news || [], loading: false });
      return;
    }

    setNewsState({ news: [], loading: true });
    try {
      const res = await fetchStartupFinancialNews(startup, { force: forceNews });
      setNewsState({ news: res.news || [], loading: false });
    } catch {
      setNewsState({ news: [], loading: false });
    }
  };

  useEffect(() => {
    if (selectedStartup) {
      loadStartupNews(selectedStartup, false);
    }
  }, [selectedStartup]);

  const handleUniversalLiveLookup = async (queryText) => {
    const q = (queryText || effectiveQuery).trim();
    if (!q) return;
    setIsLookingUpLive(true);
    try {
      const liveProfile = await lookupStartupLive(q, settings, xRuntime);
      onSelectStartup(liveProfile);
    } finally {
      setIsLookingUpLive(false);
    }
  };

  const cachedTweets = useMemo(() => {
    if (!selectedStartup) return [];
    if (selectedStartup.isLiveLookup && Array.isArray(selectedStartup.cachedTweetsPreview)) {
      return selectedStartup.cachedTweetsPreview;
    }
    return getStartupCachedTweets(selectedStartup, settings?.xProviders, xRuntime);
  }, [selectedStartup, settings?.xProviders, xRuntime]);

  const handleGenerateBrief = async () => {
    if (!selectedStartup) return;
    setIsGeneratingBrief(true);
    setBriefError('');
    try {
      const result = await generateStartupBusinessAnalysis(
        selectedStartup,
        newsState.news,
        settings
      );
      setBrief(result);
    } catch (err) {
      setBriefError(err.message || 'Failed to generate AI Business & P&L Analysis.');
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const s = selectedStartup;
  const isAlreadySaved =
    s &&
    (STARTUPS_DIRECTORY.some((d) => d.id === s.id) ||
      (settings?.customStartups || []).some(
        (c) => c.name.toLowerCase() === s.name.toLowerCase()
      ));

  const hasNumericPnl =
    s &&
    typeof s.financials?.revenueNum === 'number' &&
    typeof s.financials?.profitLossNum === 'number';
  const pnlChartData = hasNumericPnl
    ? [
        { metric: 'Revenue ($M)', value: s.financials.revenueNum, fill: '#a1a1aa' },
        {
          metric: 'Net P&L ($M)',
          value: s.financials.profitLossNum,
          fill: s.financials.profitLossNum >= 0 ? '#34d399' : '#fb7185',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Top Sub-View Switcher: Startups Directory vs Live MNC & Startup Jobs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
          <button
            type="button"
            onClick={() => setSubView('directory')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              subView === 'directory'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Rocket className="h-3.5 w-3.5" />
            Startups Directory
          </button>
          <button
            type="button"
            onClick={() => setSubView('jobs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              subView === 'jobs'
                ? 'bg-zinc-800 text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Live MNC &amp; Startup Jobs
          </button>
        </div>
      </div>

      {subView === 'jobs' ? (
        <LiveJobsView
          globalSearchQuery={searchQuery}
          customJobPortals={settings?.customJobPortals || []}
          onAddCustomPortal={onAddCustomPortal}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={onToggleBookmark}
          watchlist={watchlist}
          onAddWatchlistTag={onAddWatchlistTag}
          onRemoveWatchlistTag={onRemoveWatchlistTag}
          onOpenArticle={onOpenArticle}
          onSelectCompany={onSelectCompany}
        />
      ) : (
        <>
      {/* Header */}
      <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200">
            <Rocket className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base font-semibold text-zinc-100">
                Global Startups Radar
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                {filteredStartups.length} Startups · 6 Regions
              </span>
              {isLoadingDiscovery && (
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                  <Loader2 className="h-3 w-3 animate-spin" /> Syncing YC &amp; Product Hunt...
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Curated + YC OSS + Product Hunt &amp; Launch HN startups across 6 hubs — plus universal live lookup &amp; direct careers portals.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <DensityToggle density={density} onChange={onChangeDensity} />
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-zinc-400" />
            Add Custom
          </button>
        </div>
      </div>

      {/* Sticky Country, Stage, Type, Sector & Universal Lookup Bar */}
      <div className="sticky top-16 z-10 backdrop-blur-md bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 space-y-2.5">
        {/* Universal Live Startup Lookup Input */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && effectiveQuery && filteredStartups.length === 0) {
                  handleUniversalLiveLookup(effectiveQuery);
                }
              }}
              placeholder="Search any startup name (instant local + YC/PH match, or Deep-Search Live)..."
              className="w-full rounded-lg bg-zinc-900 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          </div>
          {effectiveQuery && (
            <button
              type="button"
              disabled={isLookingUpLive}
              onClick={() => handleUniversalLiveLookup(effectiveQuery)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-60 border border-violet-500/35 px-3 py-1.5 text-xs font-semibold text-violet-300 cursor-pointer shrink-0"
            >
              {isLookingUpLive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              {isLookingUpLive
                ? `Searching "${effectiveQuery}"...`
                : `Deep-Search "${effectiveQuery}" Live`}
            </button>
          )}
        </div>

        {/* Strict 6-Region Country Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STARTUP_REGIONS.map((r) => {
            const active = regionFilter === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRegionFilter(r.id);
                  if (r.id !== 'UK') setLondonOnly(false);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {r.label}
              </button>
            );
          })}

          {regionFilter === 'UK' && (
            <button
              type="button"
              onClick={() => setLondonOnly((prev) => !prev)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                londonOnly
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              London Hub Only
            </button>
          )}
        </div>

        {/* Startup Stage Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          {STARTUP_STAGES.map((st) => {
            const active = stageFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {stageBadgeLabel(st)}
              </button>
            );
          })}
        </div>

        {/* Type Toggle + Sector Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/70">
          <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5">
            {[
              { id: 'all', label: 'All Startups' },
              { id: 'ai', label: 'AI Startups' },
              { id: 'non-ai', label: 'Non-AI Startups' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600"
          >
            {STARTUP_SECTORS.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory (Compact or Cards) */}
      {filteredStartups.length === 0 ? (
        <EmptyStateCard
          icon={Rocket}
          title={
            effectiveQuery
              ? `No local match for "${effectiveQuery}"`
              : 'No startups match these filters'
          }
          description={
            effectiveQuery
              ? 'Click below to run a live Wikipedia, Google News & Hacker News lookup for this startup.'
              : 'Try selecting All (6 Regions), All Stages, or clearing your search query.'
          }
          onRetry={
            effectiveQuery
              ? () => handleUniversalLiveLookup(effectiveQuery)
              : undefined
          }
          retryLabel={effectiveQuery ? `Deep-Search "${effectiveQuery}" Live` : undefined}
          isRetrying={isLookingUpLive}
        />
      ) : density === 'compact' ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/80 overflow-hidden">
          {filteredStartups.map((item) => {
            const careersHref =
              item.careersUrl ||
              `${(item.website || '').replace(/\/+$/, '')}/careers`;
            return (
              <div
                key={item.id}
                onClick={() => onSelectStartup(item)}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-900 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-semibold text-zinc-100 truncate w-44 shrink-0">
                    {item.flag} {item.name}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                      item.isAI
                        ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    {item.isAI ? 'AI' : 'Non-AI'}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 hidden sm:inline shrink-0">
                    {item.stage || 'Established / Growth'}
                  </span>
                  <span className="text-xs text-zinc-400 truncate hidden md:block">
                    {item.funding.totalRaised} · {item.sector}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {careersHref && (
                    <a
                      href={careersHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200"
                    >
                      <Briefcase className="h-3 w-3" />
                      Jobs
                    </a>
                  )}
                  <span className="text-xs font-medium text-zinc-300 hover:text-white">
                    Intel &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredStartups.map((item, idx) => {
            const careersHref =
              item.careersUrl ||
              `${(item.website || '').replace(/\/+$/, '')}/careers`;
            return (
              <div
                key={item.id}
                className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  idx >= 6 ? 'deferred-card' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-100">{item.name}</h2>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {item.flag} {item.city}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          item.isAI
                            ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        {item.isAI ? 'AI' : 'Non-AI'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {item.sourceTag || item.stage || item.sector}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                    {item.summary}
                  </p>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-zinc-950/70 border border-zinc-800 p-2.5 text-[11px] tabular-nums">
                    <div>
                      <div className="text-zinc-500">Funding</div>
                      <div className="font-semibold text-zinc-200 truncate">
                        {item.funding.totalRaised}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Valuation</div>
                      <div className="font-semibold text-zinc-100 truncate">
                        {item.funding.valuation}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-500">P&amp;L</div>
                      <span
                        className={`inline-block font-semibold truncate max-w-full ${
                          item.financials.status === 'Profitable'
                            ? 'text-emerald-400'
                            : item.financials.status === 'Narrowing Losses'
                            ? 'text-amber-300'
                            : item.financials.status === 'High-Growth / Burning'
                            ? 'text-rose-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {item.financials.status === 'High-Growth / Burning'
                          ? 'Burning'
                          : item.financials.status === 'Private / Undisclosed'
                          ? 'Private'
                          : item.financials.status}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectStartup(item)}
                    className="flex-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 py-2 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                  >
                    View Full Startup Intel &rarr;
                  </button>
                  {careersHref && (
                    <a
                      href={careersHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-2 text-xs font-medium text-emerald-300 shrink-0"
                      title="Open Careers / Jobs Portal"
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      Careers
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Slide-Over Single-Startup Deep Dive Drawer */}
      <EntityDrawer
        isOpen={Boolean(s)}
        onClose={() => onSelectStartup(null)}
        title={s ? `${s.flag} ${s.name}` : ''}
        subtitle={s?.summary}
        badges={
          s && (
            <>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                {s.city}
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  s.isAI
                    ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}
              >
                {s.isAI ? 'AI' : 'Non-AI'}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                {s.stage || 'Established / Growth'}
              </span>
              {s.isLiveLookup && (
                <VerifiedFactBadge
                  score={s.factScore ?? 95}
                  breakdown={s.factBreakdown}
                  enabled={settings?.hallucinationOptimizer?.enabled !== false}
                />
              )}
            </>
          )
        }
        actions={
          s && (
            <>
              {!isAlreadySaved && onSaveCustomStartup && (
                <button
                  type="button"
                  onClick={() => onSaveCustomStartup(s)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 px-3 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save to My Startups
                </button>
              )}
              {isAlreadySaved && s.isLiveLookup && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 border border-zinc-700 px-2.5 py-1.5 text-xs text-emerald-300">
                  <Check className="h-3.5 w-3.5" /> Saved
                </span>
              )}
              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={isGeneratingBrief}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-60 border border-violet-500/35 px-3 py-1.5 text-xs font-semibold text-violet-300 cursor-pointer"
              >
                {isGeneratingBrief ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Business &amp; P&amp;L
              </button>
              <a
                href={s.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          )
        }
        kpis={
          s
            ? [
                { label: 'Total Raised', value: s.funding.totalRaised },
                { label: 'Valuation', value: s.funding.valuation },
                { label: 'Latest Revenue', value: s.financials.latestRevenue },
                {
                  label: 'P&L Status',
                  value: s.financials.status,
                  valueClass:
                    s.financials.status === 'Profitable'
                      ? 'text-emerald-400'
                      : s.financials.status === 'High-Growth / Burning'
                      ? 'text-rose-400'
                      : s.financials.status === 'Narrowing Losses'
                      ? 'text-amber-300'
                      : 'text-zinc-300',
                },
              ]
            : []
        }
        tabs={DEEP_TABS}
        activeTab={deepTab}
        onSelectTab={setDeepTab}
      >
        {/* Find Open Roles Quick-Link Bar */}
        {s && (
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-300 inline-flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-emerald-400" />
              Find Open Roles:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={
                  s.careersUrl ||
                  `${(s.website || '').replace(/\/+$/, '')}/careers`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
              >
                Official Careers <ExternalLink className="h-3 w-3" />
              </a>

              {boardJobsCheck && boardJobsCheck.count > 0 ? (
                <a
                  href={
                    boardJobsCheck.provider === 'Greenhouse'
                      ? `https://boards.greenhouse.io/${boardJobsCheck.slug}`
                      : `https://jobs.lever.co/${boardJobsCheck.slug}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-emerald-300"
                >
                  {boardJobsCheck.provider}: {boardJobsCheck.count} Open Roles
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-[11px] text-zinc-500 px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800">
                  GH/Lever: {boardJobsCheck ? 'No public board' : 'Checking...'}
                </span>
              )}

              <a
                href={`https://wellfound.com/jobs?q=${encodeURIComponent(s.name)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-200"
              >
                Wellfound <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(
                  s.name
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-200"
              >
                LinkedIn Jobs <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        {briefError && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{briefError}</span>
          </div>
        )}

        {brief && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-violet-300">Moat &amp; Advantage</div>
                <VerifiedFactBadge
                  score={brief.factScore ?? 95}
                  breakdown={brief.factBreakdown}
                  enabled={settings?.hallucinationOptimizer?.enabled !== false}
                />
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{brief.moatAdvantage}</p>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-rose-300">Biggest Financial Risk</div>
                <VerifiedFactBadge
                  score={brief.factScore ?? 95}
                  breakdown={brief.factBreakdown}
                  enabled={settings?.hallucinationOptimizer?.enabled !== false}
                />
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{brief.financialRisk}</p>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-300">Growth Outlook</div>
                <VerifiedFactBadge
                  score={brief.factScore ?? 95}
                  breakdown={brief.factBreakdown}
                  enabled={settings?.hallucinationOptimizer?.enabled !== false}
                />
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{brief.growthOutlook}</p>
            </div>
          </div>
        )}

        {s && deepTab === 'funding' && (
          <div className="space-y-5">
            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                Funding Rounds Timeline (Latest: {s.funding.latestRound} · Founded {s.founded})
              </h3>
              {s.funding.rounds?.length > 0 ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[11px] uppercase text-zinc-500">
                      <th className="py-2 pr-4">Stage</th>
                      <th className="py-2 pr-4">Amount</th>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2">Lead Investor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {s.funding.rounds.map((r, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-4 font-semibold text-zinc-100">{r.stage}</td>
                        <td className="py-2 pr-4 text-zinc-200">{r.amount}</td>
                        <td className="py-2 pr-4 text-zinc-400">{r.date}</td>
                        <td className="py-2 text-zinc-300">{r.leadInvestor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-zinc-500">No individual funding rounds recorded.</p>
              )}
            </div>

            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Key Investors (Click to Filter Directory)
              </h3>
              <div className="flex flex-wrap gap-2">
                {(s.investors || []).map((inv) => (
                  <button
                    key={inv}
                    type="button"
                    onClick={() => {
                      onSearchChange?.(inv);
                      onSelectStartup(null);
                    }}
                    className="rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                  >
                    {inv}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {s && deepTab === 'marketing' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Business Model &amp; Pricing
              </h3>
              <p className="text-xs text-zinc-200 leading-relaxed">{s.marketing.businessModel}</p>
              <div className="pt-2 border-t border-zinc-800">
                <div className="text-[11px] text-zinc-500 mb-1">Pricing</div>
                <div className="text-xs text-zinc-300">{s.marketing.pricingModel}</div>
              </div>
              <div className="pt-2 border-t border-zinc-800">
                <div className="text-[11px] text-zinc-500 mb-1">Target Audience</div>
                <div className="text-xs text-zinc-300">{s.marketing.targetAudience}</div>
              </div>
            </div>

            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                How They Market (GTM Strategy)
              </h3>
              <p className="text-xs text-zinc-200 leading-relaxed">{s.marketing.gtmStrategy}</p>
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="text-[11px] text-zinc-500">Acquisition Channels</div>
                <div className="flex flex-wrap gap-1.5">
                  {(s.marketing.acquisitionChannels || []).map((ch) => (
                    <span
                      key={ch}
                      className="rounded-md bg-zinc-950 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300"
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {s && deepTab === 'pnl' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4">
                <div className="text-xs text-zinc-400">Net Profit / Loss</div>
                <div className="text-sm font-semibold text-zinc-100 mt-1">
                  {s.financials.netProfitLoss}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4">
                <div className="text-xs text-zinc-400">Fiscal Period &amp; Source</div>
                <div className="text-sm font-semibold text-zinc-100 mt-1">
                  {s.financials.fiscalPeriod} · {s.financials.sourceNote}
                </div>
              </div>
            </div>

            {hasNumericPnl ? (
              <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4">
                <h3 className="text-xs font-semibold text-zinc-300 mb-3">
                  Revenue vs. Net Profit / Loss ($M USD)
                </h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pnlChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="metric" stroke="#a1a1aa" fontSize={12} />
                      <YAxis stroke="#71717a" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          borderColor: '#27272a',
                          borderRadius: '0.5rem',
                          fontSize: '12px',
                          color: '#f4f4f5',
                        }}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {pnlChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <EmptyStateCard
                icon={TrendingUp}
                title="Private Company — Financial Disclosures"
                description={`${s.name} does not publicly disclose audited numeric P&L statements yet (${s.financials.sourceNote}).`}
              />
            )}

            <div className="rounded-xl bg-zinc-900/50 border border-zinc-800 p-3 flex items-start gap-2 text-xs text-zinc-400">
              <Info className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
              <span>
                Private startup P&amp;L figures are based on public filings (MCA/Fintrackr in India, Companies House in UK, TSE/FSS) and media reports.
              </span>
            </div>
          </div>
        )}

        {s && deepTab === 'news' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Live Funding, Revenue &amp; P&amp;L News (Cached 6 hrs)
              </h3>
              <button
                type="button"
                onClick={() => loadStartupNews(s, true)}
                disabled={newsState.loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${newsState.loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {newsState.loading && newsState.news.length === 0 ? (
              <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-8 flex items-center justify-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Fetching Google News, TechCrunch, Entrackr &amp; HN...
              </div>
            ) : newsState.news.length === 0 ? (
              <EmptyStateCard
                icon={Newspaper}
                title={`No recent funding or P&L news for ${s.name}`}
                description="No matching stories were returned from Google News, TechCrunch, Entrackr, or Hacker News."
                onRetry={() => loadStartupNews(s, true)}
                isRetrying={newsState.loading}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {newsState.news.map((item) => {
                  const isBookmarked = bookmarkedUrls.has(item.url);
                  const { factScore, factBreakdown } = scorePrimaryItem(item);
                  return (
                    <article
                      key={item.id || item.url}
                      className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-3.5 space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] gap-2">
                          <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                            {item.source}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-zinc-500">
                              <Calendar className="h-3 w-3" />
                              {formatPublishedDate(item.publishedAt, item.timestamp)}
                            </span>
                            <VerifiedFactBadge
                              score={factScore}
                              breakdown={factBreakdown}
                              enabled={settings?.hallucinationOptimizer?.enabled !== false}
                            />
                          </div>
                        </div>
                        <h4 className="text-xs font-semibold text-zinc-100">
                          <a href={item.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {item.title}
                          </a>
                        </h4>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(item)}
                          className={`inline-flex items-center gap-1 text-xs cursor-pointer ${
                            isBookmarked ? 'text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`} />
                          {isBookmarked ? 'Saved' : 'Save'}
                        </button>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white"
                        >
                          Read <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Twitter className="h-3.5 w-3.5" /> Cached X Mentions ({cachedTweets.length})
                </h3>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                  0 Extra X Credits Used
                </span>
              </div>
              {cachedTweets.length === 0 ? (
                <EmptyStateCard
                  icon={Twitter}
                  title={`No cached X tweets mention ${s.name} yet`}
                  description="Checks again automatically at the next 5-hour X sync without spending extra credits."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cachedTweets.map((tweet) => (
                    <div
                      key={tweet.id}
                      className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-100">
                          {tweet.name} <span className="text-zinc-400">{tweet.handle}</span>
                        </span>
                        <a
                          href={tweet.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-400 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                      <p className="text-xs text-zinc-300">{tweet.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </EntityDrawer>
        </>
      )}
    </div>
  );
}
