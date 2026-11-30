import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Briefcase,
  Building2,
  Sparkles,
  Loader2,
  AlertTriangle,
  TrendingUp,
  Compass,
  ArrowUpDown,
  ExternalLink,
  Calendar,
  Settings,
  AlertCircle,
  Terminal,
} from 'lucide-react';
import { formatPublishedDate } from '../utils/dataFetcher';

function safeText(val) {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object') {
    if (typeof val.summary === 'string') return val.summary;
    if (Array.isArray(val)) return val.map(safeText).join(' ');
    return JSON.stringify(val);
  }
  return val == null ? '' : String(val);
}

export default function LayoffsHiringTab({
  hiringData,
  isLoading,
  monthlyReport,
  isGeneratingReport,
  reportError,
  onGenerateReport,
  onOpenSettings,
  searchQuery,
}) {
  const [sortKey, setSortKey] = useState('openRoles');
  const [sortDir, setSortDir] = useState('desc');

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sortedLeaderboard = useMemo(() => {
    const rows = Array.isArray(hiringData?.leaderboard)
      ? [...hiringData.leaderboard]
      : [];
    rows.sort((a, b) => {
      const valA = a?.[sortKey] ?? '';
      const valB = b?.[sortKey] ?? '';
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDir === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }
      return sortDir === 'asc'
        ? Number(valA) - Number(valB)
        : Number(valB) - Number(valA);
    });
    return rows;
  }, [hiringData?.leaderboard, sortKey, sortDir]);

  const filteredLayoffs = useMemo(() => {
    const items = Array.isArray(hiringData?.layoffArticles)
      ? hiringData.layoffArticles
      : [];
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item?.title?.toLowerCase().includes(q) ||
        item?.source?.toLowerCase().includes(q) ||
        item?.matchedKeyword?.toLowerCase().includes(q)
    );
  }, [hiringData?.layoffArticles, searchQuery]);

  const safeSnapshots = Array.isArray(hiringData?.snapshots)
    ? hiringData.snapshots
    : [];
  const hasSampleSnapshots = safeSnapshots.some((s) => s?.isSample);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-100">
                Layoffs &amp; Hiring Radar
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
                {hiringData?.totalOpenRoles || 0} Open Roles Tracked
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Live Greenhouse &amp; Lever job boards, HN &ldquo;Who is Hiring?&rdquo; skills, and Global &amp; India IT layoff signals.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-cyan-400" />
            Company Slugs
          </button>

          <button
            type="button"
            onClick={onGenerateReport}
            disabled={isGeneratingReport}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
          >
            {isGeneratingReport ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isGeneratingReport
              ? 'Generating Report...'
              : 'Generate Monthly Market & Layoff Report'}
          </button>
        </div>
      </div>

      {reportError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-center gap-2 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{reportError}</span>
        </div>
      )}

      {/* Monthly Market & Layoff Report Cards */}
      {monthlyReport && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="rounded-2xl bg-slate-900/70 border border-rose-500/25 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <h2 className="text-sm font-semibold">Roles Most at Risk</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {safeText(monthlyReport.rolesMostAtRisk)}
            </p>
          </section>

          <section className="rounded-2xl bg-slate-900/70 border border-emerald-500/25 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-300">
              <TrendingUp className="h-4 w-4 shrink-0" />
              <h2 className="text-sm font-semibold">Roles Hiring Most</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {safeText(monthlyReport.rolesHiringMost)}
            </p>
          </section>

          <section className="rounded-2xl bg-slate-900/70 border border-cyan-500/25 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-300">
              <Compass className="h-4 w-4 shrink-0" />
              <h2 className="text-sm font-semibold">Career Signal</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {safeText(monthlyReport.careerSignal)}
            </p>
          </section>
        </div>
      )}

      {/* Dual-Line Chart: Weekly Open AI/Data Roles vs. Layoff Mentions */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Weekly Open AI/Data Roles vs. Layoff Mentions
            </h2>
            <p className="text-xs text-slate-400">
              Tracks AI/Data/MLOps open requisitions against layoff news volume per week.
            </p>
          </div>
          {hasSampleSnapshots && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25">
              Sample Baseline + Live Week
            </span>
          )}
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={safeSnapshots}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
              <YAxis yAxisId="left" stroke="#22d3ee" fontSize={11} />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#fb7185"
                fontSize={11}
                allowDecimals={false}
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
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="aiDataRoles"
                name="Open AI / Data Roles"
                stroke="#22d3ee"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="layoffArticleCount"
                name="Layoff Mentions"
                stroke="#fb7185"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Hiring Leaderboard: Bar Chart + Sortable Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-1">
            Hiring Leaderboard by Role
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Openings grouped across tracked Greenhouse &amp; Lever boards.
          </p>

          {isLoading && (hiringData?.totalOpenRoles || 0) === 0 ? (
            <div className="h-60 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              Loading job boards...
            </div>
          ) : sortedLeaderboard.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500">
              No leaderboard data yet. Click Refresh Data in the top bar.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sortedLeaderboard}
                  layout="vertical"
                  margin={{ left: 10, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="bucket"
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
                    dataKey="openRoles"
                    name="Open Roles"
                    fill="#22d3ee"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-100 mb-3">
            Role Demand Breakdown (Sortable)
          </h2>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {[
                  { key: 'bucket', label: 'Role Category' },
                  { key: 'openRoles', label: 'Open Roles' },
                  { key: 'sharePct', label: 'Share' },
                  { key: 'companyCount', label: 'Companies' },
                ].map((col) => (
                  <th key={col.key} className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                    >
                      {col.label}
                      <ArrowUpDown className="h-3 w-3 text-slate-500" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {sortedLeaderboard.map((row) => (
                <tr key={row.bucket} className="hover:bg-slate-900/80">
                  <td className="py-2.5 pr-4 font-medium text-slate-200">
                    {row.bucket}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-cyan-300">
                    {row.openRoles}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-400">{row.sharePct}%</td>
                  <td className="py-2.5 pr-4 text-slate-400">{row.companyCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Company Boards & HN "Who is Hiring?" Skills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-cyan-400" />
              Tracked Company Boards
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {(hiringData?.companyBoards || []).map((board) => (
              <div
                key={board.slug}
                className="rounded-xl bg-slate-950/70 border border-slate-800 p-3"
              >
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {board.slug}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[10px] text-slate-500">{board.provider}</span>
                  <span className="text-xs font-bold text-cyan-400">
                    {board.totalJobs}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Terminal className="h-4 w-4 text-orange-400" />
              HN &ldquo;Who is Hiring?&rdquo; Top Skills
            </h2>
            {hiringData?.hnHiring?.threadUrl && (
              <a
                href={hiringData.hnHiring.threadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-orange-400 hover:text-orange-300"
              >
                Thread
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <p className="text-[11px] text-slate-400 truncate">
            {hiringData?.hnHiring?.threadTitle || 'Latest monthly Ask HN thread'}
          </p>

          <div className="flex flex-wrap gap-2">
            {(hiringData?.hnHiring?.skills || []).length === 0 ? (
              <span className="text-xs text-slate-500">
                No HN skill counts loaded yet.
              </span>
            ) : (
              hiringData.hnHiring.skills.map((item) => (
                <span
                  key={item.skill}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-slate-200"
                >
                  <span>{item.skill}</span>
                  <span className="text-[11px] font-semibold text-orange-300">
                    {item.count}
                  </span>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Layoffs Tracker Feed (Global & India IT) */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              Layoff &amp; Restructuring Signals (Global &amp; India IT)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Filtered from TechCrunch, Economic Times Tech, and Reuters Tech for layoff, job cuts, restructuring, and downsizing.
            </p>
          </div>
          <span className="text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2.5 py-0.5 rounded-full">
            {filteredLayoffs.length} Matches
          </span>
        </div>

        {filteredLayoffs.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No layoff articles matched in the latest RSS pull.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredLayoffs.slice(0, 12).map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800 p-3.5 space-y-1.5 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {item.source}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/25">
                      {item.matchedKeyword}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Calendar className="h-3 w-3" />
                    {formatPublishedDate(item.publishedAt, item.timestamp)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300 line-clamp-2">
                  {item.title}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
