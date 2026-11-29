import {
  AreaChart,
  Area,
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
  Briefcase,
  Bookmark,
  ExternalLink,
  Building2,
  Search,
  Trash2,
  Calendar,
} from 'lucide-react';
import { AI_PROVIDERS } from '../constants/settings';
import { formatPublishedDate } from '../utils/dataFetcher';

const SIGNAL_VELOCITY_DATA = [
  { day: 'Mon', labs: 14, papers: 22, hiring: 9 },
  { day: 'Tue', labs: 19, papers: 27, hiring: 12 },
  { day: 'Wed', labs: 16, papers: 31, hiring: 15 },
  { day: 'Thu', labs: 24, papers: 29, hiring: 14 },
  { day: 'Fri', labs: 28, papers: 35, hiring: 18 },
  { day: 'Sat', labs: 15, papers: 19, hiring: 7 },
  { day: 'Sun', labs: 21, papers: 24, hiring: 11 },
];

const HIRING_LAYOFF_DATA = [
  { company: 'anthropic', roles: 42, layoffs: 0 },
  { company: 'scaleai', roles: 31, layoffs: 0 },
  { company: 'vercel', roles: 18, layoffs: 0 },
  { company: 'legacy-tech', roles: 6, layoffs: 14 },
];

function PlaceholderBanner({ icon: Icon, title, subtitle, badge }) {
  return (
    <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-400">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-semibold text-slate-100">{title}</h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
              {badge || 'Placeholder View'}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

function SearchNotice({ searchQuery }) {
  if (!searchQuery.trim()) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-4 py-2.5 text-xs text-cyan-200">
      <Search className="h-4 w-4 text-cyan-400 shrink-0" />
      <span>
        Global search filter active:{' '}
        <strong className="font-semibold">&ldquo;{searchQuery}&rdquo;</strong>
      </span>
    </div>
  );
}

export default function PlaceholderViews({
  activeTab,
  settings,
  intelData,
  bookmarks,
  onToggleBookmark,
  searchQuery,
  onOpenSettings,
}) {
  const providerMeta =
    AI_PROVIDERS.find((p) => p.id === settings.aiProvider) || AI_PROVIDERS[0];

  if (activeTab === 'daily-radar') {
    return (
      <div className="space-y-6">
        <PlaceholderBanner
          icon={Radar}
          title="Daily Career Radar"
          subtitle="Your unified AI, engineering, and career intelligence briefing."
          badge="Home · Live Feeds Connected"
        />
        <SearchNotice searchQuery={searchQuery} />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4">
            <div className="text-xs font-medium text-slate-400">Active AI Mode</div>
            <div className="text-sm font-semibold text-slate-100 mt-1.5 truncate">
              {providerMeta.name}
            </div>
            <div className="text-[11px] text-cyan-400 mt-1">{providerMeta.badge}</div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4">
            <div className="text-xs font-medium text-slate-400">AI Labs &amp; News</div>
            <div className="text-2xl font-bold text-slate-100 mt-1">
              {intelData.aiLabs.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              From {settings.rssFeeds.length} configured RSS feeds
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4">
            <div className="text-xs font-medium text-slate-400">Research Papers</div>
            <div className="text-2xl font-bold text-slate-100 mt-1">
              {intelData.researchPapers.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              arXiv + HF Daily Papers
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-4">
            <div className="text-xs font-medium text-slate-400">Builder &amp; HN Signals</div>
            <div className="text-2xl font-bold text-slate-100 mt-1">
              {intelData.builderSocials.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Substacks + Algolia HN
            </div>
          </div>
        </div>

        {/* Recharts Preview */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                7-Day Signal Velocity (Preview)
              </h2>
              <p className="text-xs text-slate-400">
                Sample Recharts telemetry across Labs, Research Papers, and Hiring signals.
              </p>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              Sample Data
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={SIGNAL_VELOCITY_DATA}>
                <defs>
                  <linearGradient id="labsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="papersGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="labs"
                  name="AI Labs"
                  stroke="#22d3ee"
                  fillOpacity={1}
                  fill="url(#labsGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="papers"
                  name="Papers"
                  stroke="#818cf8"
                  fillOpacity={1}
                  fill="url(#papersGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'layoffs-hiring') {
    return (
      <div className="space-y-6">
        <PlaceholderBanner
          icon={Briefcase}
          title="Layoffs & Hiring Radar"
          subtitle="Tracks open roles on Greenhouse/Lever boards alongside industry layoff news."
        />
        <SearchNotice searchQuery={searchQuery} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-cyan-400" />
                Tracked Slugs ({settings.companySlugs.length})
              </h2>
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.companySlugs.length === 0 ? (
                <p className="text-xs text-slate-500">No company slugs added yet.</p>
              ) : (
                settings.companySlugs.map((slug) => (
                  <span
                    key={slug}
                    className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
                  >
                    {slug}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-100">
                Open Roles vs. Layoff Signals (Preview)
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Sample Data
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={HIRING_LAYOFF_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="company" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                  />
                  <Bar dataKey="roles" name="Open Roles" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="layoffs" name="Layoff Alerts" fill="#fb7185" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredBookmarks = bookmarks.filter(
    (b) =>
      !q ||
      b.title?.toLowerCase().includes(q) ||
      b.source?.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        icon={Bookmark}
        title="Saved / Bookmarks"
        subtitle="Your saved articles, research papers, and builder signals."
        badge={`${filteredBookmarks.length} Saved`}
      />
      <SearchNotice searchQuery={searchQuery} />

      {filteredBookmarks.length === 0 ? (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-10 text-center space-y-2">
          <Bookmark className="h-8 w-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No bookmarks yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Click the Bookmark button on any article, paper, or builder post to save it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBookmarks.map((item) => (
            <article
              key={item.url}
              className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25">
                    {item.source || 'Saved'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3 w-3" />
                    {formatPublishedDate(item.publishedAt, item.timestamp)}
                  </span>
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
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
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
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
