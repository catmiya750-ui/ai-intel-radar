import { useMemo } from 'react';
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
  ExternalLink,
  AlertCircle,
  BookOpen,
  Newspaper,
  Flame,
  Cpu,
  Settings,
} from 'lucide-react';
import { getActiveModeLabel } from '../utils/aiAnalyzer';
import { formatPublishedDate } from '../utils/dataFetcher';
import VerifiedFactBadge from './VerifiedFactBadge';

export default function DailyRadarTab({
  intelData,
  settings,
  report,
  isGenerating,
  analysisError,
  onGenerateRadar,
  onOpenSettings,
  searchQuery,
}) {
  const totalArticles =
    (intelData.aiLabs?.length || 0) + (intelData.builderSocials?.length || 0);

  const newPapersCount = useMemo(() => {
    const papers = intelData.researchPapers || [];
    const cutoff = Date.now() - 48 * 3600 * 1000;
    const recent = papers.filter((p) => (p.timestamp || 0) >= cutoff).length;
    return recent > 0 ? recent : papers.length;
  }, [intelData.researchPapers]);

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
    const stories = report?.topStories || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter(
      (s) =>
        s.title?.toLowerCase().includes(q) ||
        s.source?.toLowerCase().includes(q) ||
        s.kind?.toLowerCase().includes(q)
    );
  }, [report?.topStories, searchQuery]);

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
              {generatedTimeLabel && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  Report cached {generatedTimeLabel}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Executive synthesis of real capability shifts, rising skills, and high-signal stories.
            </p>
          </div>
        </div>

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
      </div>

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
        <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/80 p-4 min-h-[88px] flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-zinc-400">
              Total Articles Tracked
            </div>
            <div className="text-2xl font-bold tabular-nums text-zinc-100 mt-1">
              {totalArticles}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Labs, News &amp; Builders
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300">
            <Newspaper className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/80 p-4 min-h-[88px] flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-zinc-400">
              New Papers Today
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

      {/* 3 Executive Career Radar Cards */}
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

      {/* Keyword Momentum Chart + Top 5 Most-Discussed Stories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Keyword &amp; Framework Mentions
            </h2>
            <p className="text-xs text-slate-400">
              Extracted across live articles, HN stories, and papers.
            </p>
          </div>
          {report?.keywordCounts?.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.keywordCounts}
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
                    width={84}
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
              {filteredTopStories.map((story, idx) => (
                <a
                  key={story.id || story.url}
                  href={story.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 p-3.5 transition-all"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-cyan-400">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors line-clamp-2">
                        {story.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                        <span className="text-slate-300 font-medium">{story.source}</span>
                        <span>&middot;</span>
                        <span>{story.kind}</span>
                        <span>&middot;</span>
                        <span>{formatPublishedDate(story.publishedAt, story.timestamp)}</span>
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 mt-1" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
