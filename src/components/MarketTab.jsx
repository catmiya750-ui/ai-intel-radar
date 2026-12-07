import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Briefcase,
  TrendingUp,
  BarChart3,
  ChevronDown,
  ChevronUp,
  MapPin,
  Cpu,
} from 'lucide-react';
import { COPY, TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';
import StartupsTab from './StartupsTab';
import LayoffsHiringTab from './LayoffsHiringTab';
import { flattenCachedJobs, loadJobsCacheV2 } from '../utils/jobsFetcher';

const TECH_TERMS = [
  { label: 'Python', re: /\bpython\b/i },
  { label: 'Kubernetes', re: /\b(kubernetes|k8s)\b/i },
  { label: 'PyTorch', re: /\bpytorch\b/i },
  { label: 'Spark', re: /\b(spark|pyspark)\b/i },
  { label: 'React', re: /\breact\b/i },
  { label: 'AWS', re: /\baws\b/i },
  { label: 'TypeScript', re: /\btypescript\b/i },
  { label: 'Docker', re: /\bdocker\b/i },
  { label: 'SQL', re: /\bsql\b/i },
  { label: 'Go', re: /\b(golang|go)\b/i },
  { label: 'Rust', re: /\brust\b/i },
  { label: 'Kafka', re: /\bkafka\b/i },
];

export function computeMarketSnapshot(jobs = []) {
  const total = jobs.length;
  if (total === 0) {
    return {
      total: 0,
      topCities: [],
      remotePct: 0,
      hybridPct: 0,
      onsitePct: 0,
      topTech: [],
      techTakeaway: 'Sync live company job boards below to see market-wide hiring trends.',
    };
  }

  const cityCounts = new Map();
  let remote = 0;
  let hybrid = 0;
  let onsite = 0;
  const techCounts = new Map();

  for (const job of jobs) {
    if (job.workMode === 'Remote') remote += 1;
    else if (job.workMode === 'Hybrid') hybrid += 1;
    else onsite += 1;

    const city =
      job.workMode === 'Remote'
        ? 'Remote'
        : job.city && job.city !== 'Unspecified'
        ? job.city
        : null;
    if (city) {
      cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
    }

    const hay = `${job.title || ''} ${job.fullDescription || job.description || ''}`;
    for (const term of TECH_TERMS) {
      if (term.re.test(hay)) {
        techCounts.set(term.label, (techCounts.get(term.label) || 0) + 1);
      }
    }
  }

  const topCities = Array.from(cityCounts.entries())
    .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topTech = Array.from(techCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topTechName = topTech[0]?.name;
  const techTakeaway = topTechName
    ? `${topTechName} leads live postings (${topTech[0].count} of ${total} roles), followed by ${
        topTech[1]?.name || 'cloud & data tooling'
      }.`
    : 'Sync more job descriptions to surface top mentioned technologies.';

  return {
    total,
    topCities,
    remotePct: Math.round((remote / total) * 100),
    hybridPct: Math.round((hybrid / total) * 100),
    onsitePct: Math.round((onsite / total) * 100),
    topTech,
    techTakeaway,
  };
}

export default function MarketTab({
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
  hiringData,
  isRefreshing,
  monthlyReport,
  isGeneratingMonthly,
  monthlyReportError,
  onGenerateMonthlyReport,
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onOpenArticle,
  onSelectCompany,
}) {
  const [subView, setSubView] = useState('jobs'); // 'jobs' | 'radar'
  const [snapshotOpen, setSnapshotOpen] = useState(true);

  const snapshot = useMemo(
    () => computeMarketSnapshot(flattenCachedJobs(loadJobsCacheV2())),
    [hiringData.lastUpdated, settings?.customJobPortals?.length]
  );

  return (
    <div className="space-y-5">
      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubView('jobs')}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              subView === 'jobs'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Briefcase className="h-3.5 w-3.5" />
            {COPY.companyJobBoards} &amp; Startups
            <InfoTooltip text={TOOLTIPS.companyJobBoards} />
          </button>

          <button
            type="button"
            onClick={() => setSubView('radar')}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              subView === 'radar'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Layoffs &amp; Hiring Radar
          </button>
        </div>
      </div>

      {/* Collapsible Market-Wide Hiring Snapshot */}
      {subView === 'jobs' && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <button
            type="button"
            onClick={() => setSnapshotOpen((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Market Snapshot ({snapshot.total} live roles)
              </span>
              <InfoTooltip text={TOOLTIPS.marketSnapshot} />
            </div>
            {snapshotOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          {snapshotOpen && (
            <div className="px-5 pb-5 pt-2 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Card 1: Top Hiring Cities */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <MapPin className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                  Top Hiring Cities
                </div>
                {snapshot.topCities.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">No city data yet.</p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.topCities.map((c) => (
                      <div key={c.name} className="space-y-1">
                        <div className="flex justify-between text-[11px] tabular-nums">
                          <span className="text-[var(--text-primary)]">{c.name}</span>
                          <span className="text-[var(--text-secondary)]">
                            {c.count} ({c.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(6, c.pct)}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Card 2: Work Mode Split */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-3">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Work Mode Split
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'Remote', pct: snapshot.remotePct },
                    { label: 'Hybrid', pct: snapshot.hybridPct },
                    { label: 'On-site', pct: snapshot.onsitePct },
                  ].map((mode) => (
                    <div
                      key={mode.label}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                    >
                      <div className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                        {mode.pct}%
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">{mode.label}</div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Share across {snapshot.total} currently cached company openings.
                </p>
              </div>

              {/* Card 3: Top Mentioned Tech */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Cpu className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                  Top Mentioned Tech in Job Posts
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                  {snapshot.techTakeaway}
                </p>
                {snapshot.topTech.length > 0 && (
                  <div className="h-28 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={snapshot.topTech}
                        margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                      >
                        <XAxis
                          dataKey="name"
                          tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            borderRadius: 10,
                            fontSize: 11,
                            color: 'var(--text-primary)',
                          }}
                        />
                        <Bar
                          dataKey="count"
                          fill="var(--accent-primary)"
                          radius={[4, 4, 0, 0]}
                          barSize={18}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {subView === 'jobs' ? (
        <StartupsTab
          settings={settings}
          xRuntime={xRuntime}
          density={density}
          onChangeDensity={onChangeDensity}
          selectedStartup={selectedStartup}
          onSelectStartup={onSelectStartup}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={onToggleBookmark}
          onSaveCustomStartup={onSaveCustomStartup}
          onAddCustomPortal={onAddCustomPortal}
          onOpenSettings={onOpenSettings}
          defaultSubView="jobs"
          watchlist={watchlist}
          onAddWatchlistTag={onAddWatchlistTag}
          onRemoveWatchlistTag={onRemoveWatchlistTag}
          onOpenArticle={onOpenArticle}
          onSelectCompany={onSelectCompany}
        />
      ) : (
        <LayoffsHiringTab
          hiringData={hiringData}
          isLoading={isRefreshing}
          monthlyReport={monthlyReport}
          isGeneratingReport={isGeneratingMonthly}
          reportError={monthlyReportError}
          onGenerateReport={onGenerateMonthlyReport}
          onOpenSettings={onOpenSettings}
          searchQuery={searchQuery}
        />
      )}
    </div>
  );
}
