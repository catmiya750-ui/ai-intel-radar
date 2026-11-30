import { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  ExternalLink,
  Bookmark,
  Calendar,
  Loader2,
  Rss,
  Settings,
  Globe,
  Newspaper,
  Twitter,
  BookOpen,
  Boxes,
  Sparkles,
  Download,
  Heart,
  ChevronDown,
  ChevronUp,
  FileText,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { formatPublishedDate } from '../utils/dataFetcher';
import { AI_LABS_DIRECTORY, LAB_COUNTRIES } from '../constants/aiLabsDirectory';
import {
  fetchLabDeepDive,
  generateLabAiBrief,
  getLabCachedTweets,
  getLabLocalNewsMatches,
  loadCachedLabBrief,
  loadLabDeepDiveCache,
  mergeLabNews,
} from '../utils/labDeepDive';
import EntityDrawer from './EntityDrawer';
import DensityToggle from './DensityToggle';
import EmptyStateCard from './EmptyStateCard';
import VerifiedFactBadge from './VerifiedFactBadge';
import EasySummaryBox from './EasySummaryBox';
import { scorePrimaryItem } from '../utils/factVerifier';
import { generateEasySummary, loadEasySummaryCache } from '../utils/easySummarizer';

const LAB_CATEGORIES = [
  'All',
  'Frontier Labs',
  'Open-Source',
  'Hardware & Cloud',
  'Dev Tools',
  'Tech News',
];

const DEEP_DIVE_TABS = [
  { id: 'official', label: 'Official Posts', icon: Rss },
  { id: 'news', label: 'News & Articles', icon: Newspaper },
  { id: 'tweets', label: 'Tweets & X Mentions', icon: Twitter },
  { id: 'papers', label: 'Research Papers', icon: BookOpen },
  { id: 'models', label: 'Released Models', icon: Boxes },
];

export default function AiLabsTab({
  items,
  isLoading,
  searchQuery,
  settings,
  xRuntime,
  density,
  onChangeDensity,
  selectedLab,
  onSelectLab,
  bookmarkedUrls,
  onToggleBookmark,
  onOpenSettings,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCountry, setSelectedCountry] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [deepTab, setDeepTab] = useState('official');
  const [deepData, setDeepData] = useState(null);
  const [isLoadingDeep, setIsLoadingDeep] = useState(false);
  const [expandedPaperIds, setExpandedPaperIds] = useState(() => new Set());
  const [labBrief, setLabBrief] = useState(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState('');
  const [easySummaries, setEasySummaries] = useState({});
  const [loadingSummaryIds, setLoadingSummaryIds] = useState(() => new Set());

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

  const allLabs = useMemo(
    () => [...AI_LABS_DIRECTORY, ...(settings?.customLabs || [])],
    [settings?.customLabs]
  );

  const filteredLabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLabs.filter((lab) => {
      if (selectedCountry !== 'All' && lab.country !== selectedCountry) {
        return false;
      }
      if (!q) return true;
      return (
        lab.name.toLowerCase().includes(q) ||
        lab.focus.toLowerCase().includes(q) ||
        lab.country.toLowerCase().includes(q) ||
        lab.matchKeywords?.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [allLabs, selectedCountry, searchQuery]);

  const hallucinationEnabled = settings?.hallucinationOptimizer?.enabled !== false;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .map((item) => ({ ...item, ...scorePrimaryItem(item) }))
      .filter((item) => {
        if (verifiedOnly && item.factScore < 90) return false;
        if (selectedCategory !== 'All' && item.category !== selectedCategory) {
          return false;
        }
        if (!q) return true;
        return (
          item.title?.toLowerCase().includes(q) ||
          item.source?.toLowerCase().includes(q) ||
          item.excerpt?.toLowerCase().includes(q) ||
          item.category?.toLowerCase().includes(q)
        );
      });
  }, [items, selectedCategory, verifiedOnly, searchQuery]);

  const loadLabData = async (lab, force = false) => {
    if (!lab) return;
    setDeepTab('official');
    setBriefError('');
    setLabBrief(loadCachedLabBrief(lab.id));

    const cached = !force ? loadLabDeepDiveCache(lab.id) : null;
    if (cached) {
      setDeepData(cached);
      return;
    }

    setIsLoadingDeep(true);
    try {
      const fresh = await fetchLabDeepDive(lab, { force });
      setDeepData(fresh);
    } finally {
      setIsLoadingDeep(false);
    }
  };

  useEffect(() => {
    if (selectedLab) {
      loadLabData(selectedLab, false);
    }
  }, [selectedLab]);

  const localNewsMatches = useMemo(() => {
    if (!selectedLab) return [];
    return getLabLocalNewsMatches(selectedLab, { aiLabs: items, builderSocials: [] });
  }, [selectedLab, items]);

  const mergedNews = useMemo(
    () => mergeLabNews(localNewsMatches, deepData?.externalNews || []),
    [localNewsMatches, deepData?.externalNews]
  );

  const matchedTweets = useMemo(() => {
    if (!selectedLab) return [];
    return getLabCachedTweets(selectedLab, settings?.xProviders, xRuntime);
  }, [selectedLab, settings?.xProviders, xRuntime]);

  const handleGenerateBrief = async () => {
    if (!selectedLab) return;
    setIsGeneratingBrief(true);
    setBriefError('');
    try {
      const brief = await generateLabAiBrief(
        selectedLab,
        {
          officialPosts: deepData?.officialPosts || [],
          mergedNews,
          matchedTweets,
          papers: deepData?.papers || [],
          models: deepData?.models || [],
        },
        settings
      );
      setLabBrief(brief);
    } catch (err) {
      setBriefError(err.message || 'Failed to generate AI Deep Brief.');
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const officialPosts = deepData?.officialPosts || [];
  const papers = deepData?.papers || [];
  const models = deepData?.models || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base font-semibold text-zinc-100">
                AI Labs &amp; Big Tech
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                {filteredLabs.length} Labs · {filteredItems.length} Articles
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Click any lab for a slide-over 5-source deep dive without losing your scroll position.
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-zinc-400" />
            Manage
          </button>
        </div>
      </div>

      {/* Sticky Country & Category Filter Bar */}
      <div className="sticky top-16 z-10 backdrop-blur-md bg-zinc-950/85 border border-zinc-800 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 mr-1">
              <Globe className="h-3.5 w-3.5" /> Country:
            </span>
            {LAB_COUNTRIES.map((country) => (
              <button
                key={country}
                type="button"
                onClick={() => setSelectedCountry(country)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  selectedCountry === country
                    ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {country}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 mr-1">
            <Rss className="h-3.5 w-3.5" /> Feed:
          </span>
          {LAB_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                selectedCategory === category
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Country-Wise AI Labs Directory (Cards or Compact) */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Country-Wise AI Labs Directory ({filteredLabs.length})
        </h2>

        {filteredLabs.length === 0 ? (
          <EmptyStateCard
            icon={Globe}
            title="No matching AI labs"
            description="Adjust your country filter or search query to see tracked frontier and sovereign AI labs."
          />
        ) : density === 'compact' ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/80 overflow-hidden">
            {filteredLabs.map((lab) => (
              <div
                key={lab.id}
                onClick={() => onSelectLab(lab)}
                className="flex items-center justify-between gap-4 px-4 py-2.5 hover:bg-zinc-900 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-semibold text-zinc-100 truncate w-44 shrink-0">
                    {lab.name}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 shrink-0">
                    {lab.country}
                  </span>
                  <span className="text-xs text-zinc-400 truncate hidden sm:block">
                    {lab.focus}
                  </span>
                </div>
                <span className="text-xs font-medium text-zinc-300 hover:text-white shrink-0">
                  Deep Dive &rarr;
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredLabs.map((lab) => (
              <button
                key={lab.id}
                type="button"
                onClick={() => onSelectLab(lab)}
                className="text-left rounded-xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 p-4 space-y-2 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors">
                    {lab.name}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                    {lab.country}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 line-clamp-2">{lab.focus}</p>
                <div className="text-[11px] font-medium text-zinc-300 pt-1">
                  Open Deep Dive &rarr;
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* All Lab & Tech RSS Feeds (Cards or Compact) */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          All Lab &amp; Tech RSS Feeds ({filteredItems.length})
        </h2>

        {isLoading && items.length === 0 ? (
          <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-10 flex flex-col items-center justify-center gap-2 text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-300" />
            <span className="text-xs">Fetching RSS feeds from AI labs &amp; tech blogs...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyStateCard
            icon={Rss}
            title="No matching articles"
            description="No RSS articles matched your current category pill or search query."
          />
        ) : density === 'compact' ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/80 overflow-hidden">
            {filteredItems.map((item) => {
              const isBookmarked = bookmarkedUrls.has(item.url);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-900 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 truncate max-w-[130px] shrink-0">
                      {item.source}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-zinc-100 hover:underline truncate"
                    >
                      {item.title}
                    </a>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden md:inline text-[11px] text-zinc-500">
                      {formatPublishedDate(item.publishedAt, item.timestamp)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(item)}
                      className={`cursor-pointer ${
                        isBookmarked ? 'text-amber-300' : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                      aria-label="Bookmark"
                    >
                      <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`} />
                    </button>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-zinc-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredItems.map((item, idx) => {
              const isBookmarked = bookmarkedUrls.has(item.url);
              return (
                <article
                  key={item.id}
                  className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 flex flex-col justify-between gap-3 transition-colors ${
                    idx >= 6 ? 'deferred-card' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-200 border border-zinc-700 truncate max-w-[160px]">
                          {item.source}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800/70 text-zinc-400 border border-zinc-800">
                          {item.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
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

                    <h2 className="text-sm font-semibold text-zinc-100 leading-snug line-clamp-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {item.title}
                      </a>
                    </h2>

                    {item.excerpt && (
                      <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                        {item.excerpt}
                      </p>
                    )}

                    {easySummaries[item.id || item.url] && (
                      <EasySummaryBox
                        summary={easySummaries[item.id || item.url]}
                        originalText={`${item.title}\n\n${item.excerpt || ''}`}
                        hallucinationEnabled={hallucinationEnabled}
                        onClose={() =>
                          setEasySummaries((prev) => {
                            const next = { ...prev };
                            delete next[item.id || item.url];
                            return next;
                          })
                        }
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(item)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                          isBookmarked ? 'text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`}
                        />
                        {isBookmarked ? 'Saved' : 'Bookmark'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEasySummary(item)}
                        disabled={loadingSummaryIds.has(item.id || item.url)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                      >
                        {loadingSummaryIds.has(item.id || item.url) ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Easy Summary
                      </button>
                    </div>

                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white"
                    >
                      Read <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Slide-Over Single-Lab Deep Dive Drawer */}
      <EntityDrawer
        isOpen={Boolean(selectedLab)}
        onClose={() => onSelectLab(null)}
        title={selectedLab?.name || ''}
        subtitle={selectedLab?.focus}
        badges={
          selectedLab && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
              {selectedLab.country}
            </span>
          )
        }
        actions={
          selectedLab && (
            <>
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
                AI Deep Brief
              </button>
              <button
                type="button"
                onClick={() => loadLabData(selectedLab, true)}
                disabled={isLoadingDeep}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 cursor-pointer"
                title="Refresh Lab"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingDeep ? 'animate-spin' : ''}`} />
              </button>
            </>
          )
        }
        kpis={[
          { label: 'Official Posts', value: officialPosts.length },
          { label: 'News Articles', value: mergedNews.length },
          { label: 'X Mentions', value: matchedTweets.length },
          { label: 'Papers & Models', value: papers.length + models.length },
        ]}
        tabs={DEEP_DIVE_TABS.map((t) => ({
          ...t,
          count:
            t.id === 'official'
              ? officialPosts.length
              : t.id === 'news'
              ? mergedNews.length
              : t.id === 'tweets'
              ? matchedTweets.length
              : t.id === 'papers'
              ? papers.length
              : models.length,
        }))}
        activeTab={deepTab}
        onSelectTab={setDeepTab}
      >
        {briefError && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{briefError}</span>
          </div>
        )}

        {/* "What This Lab Is Doing Now" Summary Box */}
        <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              What This Lab Is Doing Now
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-zinc-500">
                {labBrief ? `Cached AI Brief (${labBrief.mode})` : 'Free Local Pulse (0 API Cost)'}
              </span>
              {labBrief && (
                <VerifiedFactBadge
                  score={labBrief.factScore ?? 95}
                  breakdown={labBrief.factBreakdown}
                  enabled={hallucinationEnabled}
                />
              )}
            </div>
          </div>

          {labBrief ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 space-y-1">
                <div className="font-semibold text-zinc-200">Shipped &amp; Announced</div>
                <p className="text-zinc-400 leading-relaxed">{labBrief.shippedRecently}</p>
              </div>
              <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 space-y-1">
                <div className="font-semibold text-zinc-200">Researchers &amp; Media</div>
                <p className="text-zinc-400 leading-relaxed">{labBrief.communitySaying}</p>
              </div>
              <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 space-y-1">
                <div className="font-semibold text-emerald-300">Engineer Takeaway</div>
                <p className="text-zinc-400 leading-relaxed">{labBrief.engineerTakeaway}</p>
              </div>
            </div>
          ) : (
            <ul className="space-y-1 text-xs text-zinc-300 list-disc list-inside">
              <li>
                <strong>Official:</strong>{' '}
                {officialPosts[0]?.title || 'No recent official RSS post cached yet.'}
              </li>
              <li>
                <strong>Media &amp; HN:</strong>{' '}
                {mergedNews[0]?.title || 'Scanning TechCrunch, HN, and Google News...'}
              </li>
              <li>
                <strong>Research &amp; Open Models:</strong>{' '}
                {papers[0]?.title || models[0]?.id || 'Querying arXiv & Hugging Face...'}
              </li>
            </ul>
          )}
        </div>

        {/* 5 Sub-Tab Bodies */}
        {isLoadingDeep && !deepData ? (
          <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading {selectedLab?.name} intelligence...
          </div>
        ) : deepTab === 'official' ? (
          officialPosts.length === 0 ? (
            <EmptyStateCard
              icon={Rss}
              title={`No official RSS posts for ${selectedLab?.name}`}
              description="Their official RSS feed may be unavailable or empty right now. Check News & Articles for external coverage."
              onRetry={() => loadLabData(selectedLab, true)}
              isRetrying={isLoadingDeep}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {officialPosts.map((post) => {
                const isBookmarked = bookmarkedUrls.has(post.url);
                return (
                  <article
                    key={post.id}
                    className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span className="text-zinc-300 font-medium">{selectedLab?.name}</span>
                        <span>{formatPublishedDate(post.publishedAt, post.timestamp)}</span>
                      </div>
                      <h4 className="text-xs font-semibold text-zinc-100">
                        <a href={post.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          {post.title}
                        </a>
                      </h4>
                      {post.excerpt && (
                        <p className="text-xs text-zinc-400 line-clamp-2">{post.excerpt}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(post)}
                        className={`inline-flex items-center gap-1 text-xs cursor-pointer ${
                          isBookmarked ? 'text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`} />
                        {isBookmarked ? 'Saved' : 'Save'}
                      </button>
                      <a
                        href={post.url}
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
          )
        ) : deepTab === 'news' ? (
          mergedNews.length === 0 ? (
            <EmptyStateCard
              icon={Newspaper}
              title={`No external news found for ${selectedLab?.name}`}
              description="No matching TechCrunch, Google News, or Hacker News stories were returned."
              onRetry={() => loadLabData(selectedLab, true)}
              isRetrying={isLoadingDeep}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {mergedNews.map((item) => {
                const isBookmarked = bookmarkedUrls.has(item.url);
                return (
                  <article
                    key={item.id || item.url}
                    className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                          {item.source}
                        </span>
                        <span className="text-zinc-500">
                          {formatPublishedDate(item.publishedAt, item.timestamp)}
                        </span>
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
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : deepTab === 'tweets' ? (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 text-xs font-medium text-emerald-300">
              0 Extra X Credits Used — Matched from Cached Leaders Feed
            </div>
            {matchedTweets.length === 0 ? (
              <EmptyStateCard
                icon={Twitter}
                title="No cached tweets mention this lab yet"
                description="Checks again automatically at the next 5-hour X sync without spending extra credits."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {matchedTweets.map((tweet) => (
                  <div
                    key={tweet.id}
                    className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-2"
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
                    <p className="text-xs text-zinc-300 leading-relaxed">{tweet.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : deepTab === 'papers' ? (
          papers.length === 0 ? (
            <EmptyStateCard
              icon={BookOpen}
              title={`No recent arXiv papers for ${selectedLab?.name}`}
              description="No matching preprints were returned from arXiv for this lab query."
              onRetry={() => loadLabData(selectedLab, true)}
              isRetrying={isLoadingDeep}
            />
          ) : (
            <div className="space-y-3">
              {papers.map((paper) => {
                const expanded = expandedPaperIds.has(paper.id);
                return (
                  <article
                    key={paper.id}
                    className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-500/25">
                        arXiv
                      </span>
                      <span>{formatPublishedDate(paper.publishedAt, paper.timestamp)}</span>
                    </div>
                    <h4 className="text-xs font-semibold text-zinc-100">{paper.title}</h4>
                    <p className="text-[11px] text-zinc-400 truncate">{paper.authors?.join(', ')}</p>
                    {expanded && paper.abstract && (
                      <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-3 text-xs text-zinc-300 leading-relaxed">
                        {paper.abstract}
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPaperIds((prev) => {
                            const next = new Set(prev);
                            next.has(paper.id) ? next.delete(paper.id) : next.add(paper.id);
                            return next;
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer"
                      >
                        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        {expanded ? 'Hide Abstract' : 'Show Abstract'}
                      </button>
                      <div className="flex items-center gap-3">
                        {paper.pdfUrl && (
                          <a
                            href={paper.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white"
                          >
                            <FileText className="h-3.5 w-3.5" /> PDF
                          </a>
                        )}
                        <a
                          href={paper.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white"
                        >
                          arXiv <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : models.length === 0 ? (
          <EmptyStateCard
            icon={Boxes}
            title={`No Hugging Face models found for "${selectedLab?.hfOrg}"`}
            description="This lab may not publish weights under that organization slug."
            onRetry={() => loadLabData(selectedLab, true)}
            isRetrying={isLoadingDeep}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {models.map((m) => (
              <a
                key={m.id}
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 p-3.5 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                    {m.pipelineTag}
                  </span>
                  <ExternalLink className="h-3 w-3 text-zinc-500 group-hover:text-zinc-200" />
                </div>
                <div className="text-xs font-semibold text-zinc-100 truncate">{m.id}</div>
                <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Download className="h-3 w-3" /> {m.downloads.toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3 w-3" /> {m.likes.toLocaleString()}
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </EntityDrawer>
    </div>
  );
}
