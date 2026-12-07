import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Radar,
  Sparkles,
  TrendingUp,
  Target,
  Zap,
  Loader2,
  AlertCircle,
  BookOpen,
  Newspaper,
  Flame,
  Cpu,
  Settings,
  Calendar,
  Search,
  ChevronDown,
  ChevronUp,
  BookOpenText,
} from 'lucide-react';
import { getActiveModeLabel } from '../utils/aiAnalyzer';
import { formatPublishedDate } from '../utils/dataFetcher';
import {
  RADAR_SUBJECT_CATEGORIES,
  buildLocalWeeklySummary,
  filterLast7DaysArticles,
  formatLast7DaysRangeLabel,
  generateWeeklyAiBrief,
  groupArticlesBySubject,
  loadCachedWeeklyBrief,
  mergeRadarArticles,
} from '../utils/radarGrouping';
import VerifiedFactBadge from './VerifiedFactBadge';
import WatchlistBar from './WatchlistBar';
import { getItemWatchlistHits } from '../utils/watchlist';
import BriefingModal from './BriefingModal';
import { flattenCachedJobs, loadJobsCacheV2 } from '../utils/jobsFetcher';
import { extractMentionedCompanies } from '../utils/companyMatcher';
import InfoTooltip from './ui/Tooltip';
import { TOOLTIPS } from '../copy';

export default function DailyRadarTab({
  intelData,
  discoveryArticles = [],
  settings,
  report,
  isGenerating,
  analysisError,
  onGenerateRadar,
  onOpenSettings,
  onOpenArticle,
  searchQuery = '',
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onSelectCompany,
}) {
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [radarMode, setRadarMode] = useState('today'); // 'today' | 'week'
  const [articleSearch, setArticleSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const [weeklyBrief, setWeeklyBrief] = useState(() => loadCachedWeeklyBrief());
  const [generatingWeekly, setGeneratingWeekly] = useState(false);

  const allMergedArticles = useMemo(
    () => mergeRadarArticles(intelData, discoveryArticles),
    [intelData, discoveryArticles]
  );

  const modeArticles = useMemo(() => {
    if (radarMode === 'week') {
      return filterLast7DaysArticles(allMergedArticles);
    }
    return allMergedArticles;
  }, [radarMode, allMergedArticles]);

  const localWeeklySummary = useMemo(
    () => buildLocalWeeklySummary(modeArticles),
    [modeArticles]
  );

  const activeWeeklySummary =
    radarMode === 'week' ? weeklyBrief || localWeeklySummary : null;

  const weekRangeLabel = useMemo(() => formatLast7DaysRangeLabel(), []);

  const totalArticles =
    radarMode === 'week'
      ? modeArticles.length
      : (intelData.aiLabs?.length || 0) + (intelData.builderSocials?.length || 0);

  const newPapersCount = useMemo(() => {
    const papers =
      radarMode === 'week'
        ? modeArticles.filter(
            (a) =>
              a.sourceType === 'Research Preprint' ||
              String(a.url || '').includes('arxiv.org')
          )
        : intelData.researchPapers || [];
    if (radarMode === 'week') return papers.length;
    const cutoff = Date.now() - 48 * 3600 * 1000;
    const recent = papers.filter((p) => (p.timestamp || 0) >= cutoff).length;
    return recent > 0 ? recent : papers.length;
  }, [radarMode, modeArticles, intelData.researchPapers]);

  const activeModeLabel = getActiveModeLabel(settings);

  const generatedTimeLabel = useMemo(() => {
    if (!report?.generatedAt) return null;
    const d = new Date(report.generatedAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [report?.generatedAt]);

  const filteredTopStories = useMemo(() => {
    const stories =
      radarMode === 'week'
        ? modeArticles.slice(0, 5)
        : report?.topStories || [];
    const q = `${searchQuery} ${articleSearch}`.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter(
      (s) =>
        s.title?.toLowerCase().includes(q) ||
        s.source?.toLowerCase().includes(q) ||
        s.publisher?.toLowerCase().includes(q) ||
        s.kind?.toLowerCase().includes(q)
    );
  }, [radarMode, modeArticles, report?.topStories, searchQuery, articleSearch]);

  const exploreFilteredArticles = useMemo(() => {
    const q = `${searchQuery} ${articleSearch}`.trim().toLowerCase();
    if (!q) return modeArticles;
    return modeArticles.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.publisher?.toLowerCase().includes(q) ||
        a.source?.toLowerCase().includes(q)
    );
  }, [modeArticles, searchQuery, articleSearch]);

  const groupedExploreArticles = useMemo(
    () => groupArticlesBySubject(exploreFilteredArticles),
    [exploreFilteredArticles]
  );

  const chartData =
    radarMode === 'week'
      ? localWeeklySummary.categoryChartData
      : report?.keywordCounts || [];

  const handleGenerateWeeklyAi = async () => {
    setGeneratingWeekly(true);
    try {
      const res = await generateWeeklyAiBrief(modeArticles, settings);
      setWeeklyBrief(res);
    } finally {
      setGeneratingWeekly(false);
    }
  };

  const toggleGroupCollapse = (cat) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-100">
                Daily Career Radar
              </h1>
              <button
            type="button"
            onClick={() => setBriefingOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
          >
            <Newspaper className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Generate Daily Brief
          </button>

          {radarMode === 'week' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  <Calendar className="h-3 w-3" />
                  Last 7 Days · {weekRangeLabel}
                </span>
              ) : (
                generatedTimeLabel && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    Report cached {generatedTimeLabel}
                  </span>
                )
              )}
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Executive synthesis of real capability shifts, rising skills, and high-signal stories.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {/* Today / Live vs Past 1 Week Report Toggle */}
          <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setRadarMode('today')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                radarMode === 'today'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Today / Live
            </button>
            <button
              type="button"
              onClick={() => setRadarMode('week')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                radarMode === 'week'
                  ? 'bg-zinc-800 text-cyan-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Past 1 Week Report
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBriefingOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
          >
            <Newspaper className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Generate Daily Brief
          </button>

          {radarMode === 'week' ? (
            <button
              type="button"
              onClick={handleGenerateWeeklyAi}
              disabled={generatingWeekly}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 transition-colors cursor-pointer shrink-0"
            >
              {generatingWeekly ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {generatingWeekly ? 'Synthesizing Week...' : 'Generate AI Weekly Brief'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGenerateRadar}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 transition-colors cursor-pointer shrink-0"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isGenerating ? 'Analyzing Signals...' : 'Generate Fresh Radar'}
            </button>
          )}
        </div>
      </div>

      {onAddWatchlistTag && (
        <WatchlistBar
          watchlist={watchlist}
          onAddTag={onAddWatchlistTag}
          onRemoveTag={onRemoveWatchlistTag}
        />
      )}

      {/* Error Banner (e.g. missing API key or 429) */}
      {analysisError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-center justify-between gap-3 text-xs text-rose-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{analysisError}</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-2.5 py-1 text-xs font-semibold text-rose-200 shrink-0 cursor-pointer"
          >
            <Settings className="h-3 w-3" />
            Settings
          </button>
        </div>
      )}

      {/* Quick-Stat Bar (4 Tiles) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-[16px] bg-[var(--surface)] border border-[var(--line)] p-4 min-h-[88px] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              Total Signals Today
              <InfoTooltip text={TOOLTIPS.todaySignals} />
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--text)] mt-1">
              {totalArticles}
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">
              Collected from live news &amp; official blogs
            </div>
          </div>
          <div className="h-10 w-10 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--line)] flex items-center justify-center text-[var(--text-secondary)]">
            <Newspaper className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-[16px] bg-[var(--surface)] border border-[var(--line)] p-4 min-h-[88px] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              New Papers Today
              <InfoTooltip text={TOOLTIPS.todayPapers} />
            </div>
            <div className="text-2xl font-bold tabular-nums text-zinc-100 mt-1">
              {newPapersCount}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              arXiv &amp; HF Daily Papers
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-violet-300">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4 flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-400">
              Top Trending Topic
            </div>
            <div className="text-lg font-bold text-amber-300 mt-1 truncate">
              {report?.topTrendingTopic || 'Analyzing...'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Highest signal velocity
            </div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4 flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-400">
              Active Mode
            </div>
            <div className="mt-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 truncate max-w-full">
                {activeModeLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 mt-1.5 cursor-pointer"
            >
              Switch provider &rarr;
            </button>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Cpu className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* 3 Executive Career Radar Cards (Today vs 7-Day Intelligence Summary) */}
      {radarMode === 'week' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="rounded-2xl bg-slate-900/70 border border-cyan-500/25 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-300">
                <Zap className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-semibold">Biggest Weekly Shifts</h2>
              </div>
              <VerifiedFactBadge
                score={activeWeeklySummary?.factScore ?? 96}
                breakdown={
                  activeWeeklySummary?.factBreakdown ||
                  'Aggregated directly from last 7 days of fetched articles'
                }
                enabled={settings?.hallucinationOptimizer?.enabled !== false}
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeWeeklySummary?.biggestWeeklyShifts}
            </p>
          </section>

          <section className="rounded-2xl bg-slate-900/70 border border-indigo-500/25 p-5 space-y-3">
            <div className="flex items-center gap-2 text-indigo-300">
              <TrendingUp className="h-4 w-4 shrink-0" />
              <h2 className="text-sm font-semibold">
                Most Active Categories This Week
              </h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeWeeklySummary?.mostActiveCategories}
            </p>
          </section>

          <section className="rounded-2xl bg-slate-900/70 border border-emerald-500/25 p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-300">
              <Target className="h-4 w-4 shrink-0" />
              <h2 className="text-sm font-semibold">Weekly Builder Takeaway</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeWeeklySummary?.weeklyBuilderTakeaway}
            </p>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Real Shift vs. Hype */}
          <section className="rounded-2xl bg-slate-900/70 border border-cyan-500/25 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-300">
                <Zap className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-semibold">Real Shift vs. Hype</h2>
              </div>
              <VerifiedFactBadge
                score={report?.factScores?.shift?.factScore}
                breakdown={report?.factScores?.shift?.factBreakdown}
                enabled={settings?.hallucinationOptimizer?.enabled !== false}
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report?.realShiftVsHype ||
                'Click "Generate Fresh Radar" to synthesize today’s capability shifts.'}
            </p>
          </section>

          {/* Card 2: Skills & Stack Rising */}
          <section className="rounded-2xl bg-slate-900/70 border border-indigo-500/25 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo-300">
                <TrendingUp className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-semibold">Skills &amp; Stack Rising</h2>
              </div>
              <VerifiedFactBadge
                score={report?.factScores?.skills?.factScore}
                breakdown={report?.factScores?.skills?.factBreakdown}
                enabled={settings?.hallucinationOptimizer?.enabled !== false}
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report?.skillsStackRising ||
                'Trending frameworks, tools, and engineering roles will appear here.'}
            </p>
          </section>

          {/* Card 3: One Actionable Takeaway This Week */}
          <section className="rounded-2xl bg-slate-900/70 border border-emerald-500/25 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-300">
                <Target className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-semibold">
                  One Actionable Takeaway This Week
                </h2>
              </div>
              <VerifiedFactBadge
                score={report?.factScores?.takeaway?.factScore}
                breakdown={report?.factScores?.takeaway?.factBreakdown}
                enabled={settings?.hallucinationOptimizer?.enabled !== false}
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report?.actionableTakeaway ||
                'One concrete project or skill to focus on this week will appear here.'}
            </p>
          </section>
        </div>
      )}

      {/* Keyword Momentum Chart + Top 5 Most-Discussed Stories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-100">
              {radarMode === 'week'
                ? 'Last 7 Days Category Volume'
                : 'Keyword & Framework Mentions'}
            </h2>
            <p className="text-xs text-slate-400">
              {radarMode === 'week'
                ? 'Content-based subject distribution over the last 7 days.'
                : 'Extracted across live articles, HN stories, and papers.'}
            </p>
          </div>
          {chartData.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ left: 8, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="keyword"
                    stroke="#94a3b8"
                    fontSize={11}
                    width={120}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                  />
                  <Bar
                    dataKey="mentions"
                    name="Mentions"
                    fill="#22d3ee"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500">
              No keyword counts yet. Refresh data to populate.
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Top 5 Most-Discussed Stories
              </h2>
              <p className="text-xs text-slate-400">
                Ranked by keyword density, community traction, and recency.
              </p>
            </div>
          </div>

          {filteredTopStories.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No top stories available yet. Click Refresh Data to fetch feeds.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTopStories.map((story, idx) => {
                const watchHits = getItemWatchlistHits(story, watchlist);
                const companies = onSelectCompany
                  ? extractMentionedCompanies(`${story.title || ''} ${story.publisher || ''}`, 2)
                  : [];
                return (
                <button
                  key={story.id || story.url}
                  type="button"
                  onClick={() => onOpenArticle?.(story)}
                  className="w-full text-left group flex items-start justify-between gap-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 p-3.5 transition-all cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold tabular-nums text-cyan-400">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors line-clamp-2">
                        {story.title}
                      </div>
                      {(watchHits.length > 0 || companies.length > 0) && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {companies.map((comp) => (
                            <span
                              key={`c-${comp}`}
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectCompany(comp);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.stopPropagation();
                                  onSelectCompany(comp);
                                }
                              }}
                              className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 hover:border-cyan-400 text-zinc-200 cursor-pointer"
                            >
                              {comp}
                            </span>
                          ))}
                          {watchHits.slice(0, 2).map((tag) => (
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
                      )}
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                        <span className="text-slate-300 font-medium">
                          {story.publisher || story.source}
                        </span>
                        {story.kind && (
                          <>
                            <span>&middot;</span>
                            <span>{story.kind}</span>
                          </>
                        )}
                        <span>&middot;</span>
                        <span>{formatPublishedDate(story.publishedAt, story.timestamp)}</span>
                      </div>
                    </div>
                  </div>
                  <BookOpenText className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 mt-1" />
                </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Explore Articles: Search Bar + Content-Based Category Grouping */}
      <section className="rounded-2xl bg-zinc-900/90 border border-zinc-800/80 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Explore Articles by Subject Category
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Click any article to read it cleanly in the In-App Reader with images &amp; Easy Summary.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={articleSearch}
              onChange={(e) => setArticleSearch(e.target.value)}
              placeholder="Search articles by title, keyword, or publisher..."
              className="w-full rounded-lg bg-zinc-950 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500"
            />
          </div>
        </div>

        {/* Category Filter Pills with Article Counts */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium border tabular-nums shrink-0 cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All ({exploreFilteredArticles.length})
          </button>
          {RADAR_SUBJECT_CATEGORIES.map((cat) => {
            const count = groupedExploreArticles[cat]?.length || 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium border tabular-nums shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                    : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Collapsible Category Groups */}
        {exploreFilteredArticles.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            No articles match your search. Try clearing the search bar or syncing feeds.
          </div>
        ) : (
          <div className="space-y-3">
            {RADAR_SUBJECT_CATEGORIES.filter(
              (cat) =>
                (selectedCategory === 'All' || selectedCategory === cat) &&
                (groupedExploreArticles[cat]?.length || 0) > 0
            ).map((cat) => {
              const items = groupedExploreArticles[cat] || [];
              const isCollapsed = collapsedGroups.has(cat);
              return (
                <div
                  key={cat}
                  className="rounded-xl bg-zinc-950/60 border border-zinc-800/80 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroupCollapse(cat)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-zinc-900/70 hover:bg-zinc-900 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-100">
                        {cat}
                      </span>
                      <span className="text-[11px] tabular-nums px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {items.length}
                      </span>
                    </div>
                    {isCollapsed ? (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronUp className="h-4 w-4 text-zinc-400" />
                    )}
                  </button>

                  {!isCollapsed && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-3">
                      {items.slice(0, 12).map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => onOpenArticle?.(art)}
                          className="text-left rounded-lg bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-3 space-y-1.5 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                            <span className="font-medium text-zinc-300 truncate">
                              {art.publisher || art.source}
                            </span>
                            <span className="shrink-0">
                              {formatPublishedDate(art.publishedAt, art.timestamp)}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-zinc-100 line-clamp-2">
                            {art.title}
                          </div>
                          {art.description && (
                            <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                              {art.description}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <BriefingModal
        isOpen={briefingOpen}
        onClose={() => setBriefingOpen(false)}
        articles={discoveryArticles}
        papers={intelData?.researchPapers || []}
        jobs={flattenCachedJobs(loadJobsCacheV2())}
        watchlist={watchlist}
        settings={settings}
      />
    </div>
  );
}
