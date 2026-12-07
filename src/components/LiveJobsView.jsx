import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  X,
  Building2,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  buildOfficialPortalSearchUrl,
  COMPANY_GROUP_PILLS,
  DEFAULT_ROLE_FILTERS,
  INDIA_CITIES,
  JOB_PORTALS_CONFIG,
} from '../constants/jobPortalsConfig';
import {
  flattenCachedJobs,
  getCompanyHiringPulseMap,
  loadCustomRoles,
  loadJobsCacheV2,
  parseCityAndWorkMode,
  parseExperienceInfo,
  saveCustomRoles,
  saveJobsCacheV2,
  syncLiveJobPortals,
  updateJobsPulseSnapshot,
} from '../utils/jobsFetcher';
import { getAllSeenJobIds, markJobsAsSeen } from '../services/articlesDB';
import { testAndFetchCustomPortal } from '../utils/portalUrlParser';
import { TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';
import EmptyStateCard from './EmptyStateCard';
import WatchlistBar from './WatchlistBar';
import { getItemWatchlistHits } from '../utils/watchlist';

export const SAVED_JOB_VIEWS_KEY = 'nous_saved_job_views_v1';

export function loadSavedJobViews() {
  try {
    const raw = localStorage.getItem(SAVED_JOB_VIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedJobViews(views = []) {
  try {
    localStorage.setItem(SAVED_JOB_VIEWS_KEY, JSON.stringify(views));
  } catch {
    // Ignore storage errors
  }
}

const EXPERIENCE_PILLS = [
  { id: 'All Exp', label: 'All Exp' },
  { id: 'Intern', label: 'Intern' },
  { id: '0–2 yrs', label: '0–2 yrs (Junior)' },
  { id: '2–5 yrs', label: '2–5 yrs' },
  { id: '5+ yrs', label: '5+ yrs (Senior)' },
];

function matchesRoleKeyword(title = '', roleFilter = 'All Roles') {
  if (!roleFilter || roleFilter === 'All Roles') return true;
  const t = title.toLowerCase();
  if (roleFilter === 'AI / ML') {
    return /\b(ai|ml|machine learning|deep learning|llm|nlp|vision|research|scientist|genai)\b/.test(
      t
    );
  }
  if (roleFilter === 'Backend') {
    return /\b(backend|back-end|distributed|systems|api|platform|java|golang|python|node)\b/.test(
      t
    );
  }
  if (roleFilter === 'Frontend / Fullstack') {
    return /\b(frontend|front-end|fullstack|full-stack|full stack|react|typescript|ui|web|product engineer)\b/.test(
      t
    );
  }
  if (roleFilter === 'Data') {
    return /\b(data|analytics|etl|spark|warehouse|sql|bi)\b/.test(t);
  }
  if (roleFilter === 'DevOps / Cloud') {
    return /\b(devops|sre|cloud|infra|infrastructure|kubernetes|reliability|security)\b/.test(
      t
    );
  }
  if (roleFilter === 'Product') {
    return /\b(product manager|product lead|pm|design|ux)\b/.test(t);
  }
  return t.includes(roleFilter.toLowerCase());
}

export default function LiveJobsView({
  globalSearchQuery = '',
  customJobPortals = [],
  onAddCustomPortal,
  bookmarkedUrls = new Set(),
  onToggleBookmark,
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onOpenArticle,
  onSelectCompany,
}) {
  const [jobsCache, setJobsCache] = useState(() => loadJobsCacheV2());
  const [syncProgress, setSyncProgress] = useState({
    completed: 0,
    total: 0,
    syncing: false,
  });

  const [companyGroup, setCompanyGroup] = useState('All');
  const [locationScope, setLocationScope] = useState('India'); // 'All' | 'India' | 'Global'
  const [indiaCity, setIndiaCity] = useState('All India');
  const [roleFilter, setRoleFilter] = useState('All Roles');
  const [freshnessFilter, setFreshnessFilter] = useState('all'); // 'all' | '24h' | '3d'
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [savedViews, setSavedViews] = useState(() => loadSavedJobViews());
  const [showSaveViewForm, setShowSaveViewForm] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');
  const [seenJobIds, setSeenJobIds] = useState(() => new Set());
  const [seenLoaded, setSeenLoaded] = useState(false);

  useEffect(() => {
    getAllSeenJobIds()
      .then((ids) => {
        setSeenJobIds(ids);
        setSeenLoaded(true);
      })
      .catch(() => setSeenLoaded(true));
  }, []);
  const [expFilter, setExpFilter] = useState('All Exp');
  const [customRoles, setCustomRoles] = useState(() => loadCustomRoles());
  const [newRoleInput, setNewRoleInput] = useState('');
  const [showAddRole, setShowAddRole] = useState(false);
  const [jobSearch, setJobSearch] = useState('');
  const [viewMode, setViewMode] = useState('all'); // 'all' | 'grouped'
  const [expandedJobIds, setExpandedJobIds] = useState(() => new Set());

  // Paste Any Career Portal URL state
  const [portalNameInput, setPortalNameInput] = useState('');
  const [portalUrlInput, setPortalUrlInput] = useState('');
  const [isAddingPortal, setIsAddingPortal] = useState(false);
  const [portalToast, setPortalToast] = useState(null);

  const runSync = async (force = false) => {
    setSyncProgress((prev) => ({ ...prev, syncing: true }));
    try {
      const updated = await syncLiveJobPortals({
        force,
        customJobPortals,
        onProgress: ({ completed, total, cache }) => {
          setJobsCache(cache);
          setSyncProgress({ completed, total, syncing: completed < total });
        },
      });
      updateJobsPulseSnapshot(updated);
      setJobsCache(updated);
    } finally {
      setSyncProgress((prev) => ({ ...prev, syncing: false }));
    }
  };

  const hiringPulseMap = useMemo(() => getCompanyHiringPulseMap(jobsCache), [jobsCache]);

  const handleReadJd = (job) => {
    if (!onOpenArticle) return;
    const richBody = (job.fullDescription || job.description || '').trim();
    const md = richBody
      ? `# ${job.title}\n\n**Company:** ${job.companyName}  \n**Location:** ${job.location} (${job.workMode})  \n**Experience:** ${job.experienceRequired}\n\n---\n\n${richBody}`
      : undefined;
    onOpenArticle({
      id: job.id,
      title: `${job.companyName} — ${job.title}`,
      url: job.applyUrl,
      publisher: job.companyName,
      source: job.companyName,
      sourceType: 'Primary Source',
      publishedAt: job.updatedAt,
      description: job.descriptionSnippet || richBody.slice(0, 220),
      markdown: md,
      isJobDescription: true,
    });
  };

  useEffect(() => {
    runSync(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customJobPortals.length]);

  const allCachedJobs = useMemo(() => {
    return flattenCachedJobs(jobsCache).map((job) => {
      if (job.city && job.experienceBucket) return job;
      const { city, workMode } = parseCityAndWorkMode(job.location);
      const { experienceRequired, experienceBucket } = parseExperienceInfo(
        job.title,
        job.fullDescription || ''
      );
      return {
        ...job,
        city: job.city || city,
        workMode: job.workMode || workMode,
        experienceRequired: job.experienceRequired || experienceRequired,
        experienceBucket: job.experienceBucket || experienceBucket,
      };
    });
  }, [jobsCache]);

  const effectiveSearch = (jobSearch || globalSearchQuery).trim().toLowerCase();

  const filteredJobs = useMemo(() => {
    return allCachedJobs.filter((job) => {
      if (companyGroup !== 'All' && job.companyGroup !== companyGroup) return false;

      if (locationScope === 'India') {
        if (!job.isIndia) return false;
        if (indiaCity !== 'All India') {
          const locLower = `${job.location || ''} ${job.city || ''}`.toLowerCase();
          if (indiaCity === 'Delhi NCR') {
            if (!/(delhi|ncr|noida|gurgaon|gurugram)/i.test(locLower)) return false;
          } else if (indiaCity === 'Remote India') {
            if (!/(remote)/i.test(locLower)) return false;
          } else if (indiaCity === 'Bengaluru') {
            if (!/(bengaluru|bangalore)/i.test(locLower)) return false;
          } else if (!locLower.includes(indiaCity.toLowerCase())) {
            return false;
          }
        }
      } else if (locationScope === 'Global') {
        if (job.isIndia) return false;
      }

      if (expFilter !== 'All Exp' && job.experienceBucket !== expFilter) {
        return false;
      }

      if (!matchesRoleKeyword(job.title, roleFilter)) return false;

      if (freshnessFilter !== 'all') {
        const jobMs = Date.parse(job.updatedAt || '');
        const maxAgeMs = freshnessFilter === '24h' ? 24 * 3600 * 1000 : 3 * 24 * 3600 * 1000;
        if (Number.isNaN(jobMs) || Date.now() - jobMs > maxAgeMs) return false;
      }

      if (watchlistOnly && watchlist.length > 0) {
        if (getItemWatchlistHits(job, watchlist).length === 0) return false;
      }

      if (effectiveSearch) {
        return (
          job.title?.toLowerCase().includes(effectiveSearch) ||
          job.companyName?.toLowerCase().includes(effectiveSearch) ||
          job.location?.toLowerCase().includes(effectiveSearch) ||
          job.city?.toLowerCase().includes(effectiveSearch)
        );
      }

      return true;
    });
  }, [
    allCachedJobs,
    companyGroup,
    locationScope,
    indiaCity,
    expFilter,
    roleFilter,
    freshnessFilter,
    watchlistOnly,
    watchlist,
    effectiveSearch,
  ]);

  const allCompanies = useMemo(
    () => [...JOB_PORTALS_CONFIG, ...(customJobPortals || [])],
    [customJobPortals]
  );

  const filteredCompanies = useMemo(() => {
    return allCompanies.filter((c) => {
      if (companyGroup !== 'All' && c.companyGroup !== companyGroup) return false;
      if (locationScope === 'India') {
        if (!c.indiaHubs || c.indiaHubs.length === 0) return false;
        if (
          indiaCity !== 'All India' &&
          !c.indiaHubs.some((h) => h.toLowerCase() === indiaCity.toLowerCase())
        ) {
          return false;
        }
      }
      if (effectiveSearch) {
        return (
          c.name.toLowerCase().includes(effectiveSearch) ||
          c.companyGroup.toLowerCase().includes(effectiveSearch) ||
          c.indiaHubs?.some((h) => h.toLowerCase().includes(effectiveSearch))
        );
      }
      return true;
    });
  }, [allCompanies, companyGroup, locationScope, indiaCity, effectiveSearch]);

  const handleAddCustomRole = (e) => {
    e.preventDefault();
    const cleaned = newRoleInput.trim();
    if (!cleaned) return;
    if (
      !DEFAULT_ROLE_FILTERS.includes(cleaned) &&
      !customRoles.includes(cleaned)
    ) {
      const next = [...customRoles, cleaned];
      setCustomRoles(next);
      saveCustomRoles(next);
    }
    setRoleFilter(cleaned);
    setNewRoleInput('');
    setShowAddRole(false);
  };

  const handleDeleteCustomRole = (role) => {
    const next = customRoles.filter((r) => r !== role);
    setCustomRoles(next);
    saveCustomRoles(next);
    if (roleFilter === role) setRoleFilter('All Roles');
  };

  const handleAddPortalByUrl = async (e) => {
    e.preventDefault();
    const trimmed = portalUrlInput.trim();
    if (!trimmed) return;
    try {
      new URL(trimmed);
    } catch {
      setPortalToast({ ok: false, message: 'Enter a valid https:// career portal URL.' });
      return;
    }

    setIsAddingPortal(true);
    setPortalToast(null);
    try {
      const { company, jobs, message } = await testAndFetchCustomPortal(
        trimmed,
        portalNameInput
      );
      onAddCustomPortal?.(company);

      const nextCache = {
        companies: {
          ...jobsCache.companies,
          [company.id]: {
            jobs,
            lastFetchedAt: Date.now(),
            error: null,
          },
        },
        updatedAt: Date.now(),
      };
      saveJobsCacheV2(nextCache);
      setJobsCache(nextCache);
      setPortalToast({ ok: true, message });
      setPortalNameInput('');
      setPortalUrlInput('');
    } catch (err) {
      setPortalToast({ ok: false, message: err?.message || 'Failed to add portal.' });
    } finally {
      setIsAddingPortal(false);
    }
  };

  const toggleJobDetails = (id) => {
    setExpandedJobIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      {/* + Add Company by Career URL */}
      <form
        onSubmit={handleAddPortalByUrl}
        className="rounded-[16px] bg-[var(--surface)] border border-[var(--line)] p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            Add Company by Career URL (Auto-Detects Greenhouse, Lever, Ashby, SmartRecruiters &amp; Workday)
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={portalNameInput}
            onChange={(e) => setPortalNameInput(e.target.value)}
            placeholder="Company Name (optional)"
            className="sm:w-48 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
          />
          <input
            type="url"
            value={portalUrlInput}
            onChange={(e) => setPortalUrlInput(e.target.value)}
            placeholder="Paste Career Portal URL (e.g., https://boards.greenhouse.io/anthropic)"
            className="flex-1 min-w-0 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
          />
          <button
            type="submit"
            disabled={isAddingPortal}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-60 border border-emerald-500/35 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer shrink-0"
          >
            {isAddingPortal ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {isAddingPortal ? 'Fetching...' : 'Fetch & Add'}
          </button>
        </div>

        {portalToast && (
          <div
            className={`inline-flex items-center gap-1.5 text-xs ${
              portalToast.ok ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {portalToast.ok && <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>{portalToast.message}</span>
          </div>
        )}
      </form>

      {/* Status & Force Refresh Bar */}
      <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5">
            <Briefcase className="h-4 w-4 text-emerald-400" />
            Live MNC &amp; Startup Jobs
          </span>
          <span className="text-[11px] tabular-nums px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
            {filteredJobs.length} Open Roles · {filteredCompanies.length} Companies
          </span>
          <span className="text-[11px] text-zinc-400">
            {syncProgress.syncing
              ? `Syncing portals: ${syncProgress.completed} / ${syncProgress.total} • Cached jobs shown`
              : `Portals cached (${syncProgress.completed || '6h TTL'})`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => runSync(true)}
          disabled={syncProgress.syncing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${syncProgress.syncing ? 'animate-spin' : ''}`}
          />
          {syncProgress.syncing ? 'Syncing...' : 'Force Refresh All'}
        </button>
      </div>

      {/* Sticky India-First Filter Bar */}
      <div className="sticky top-16 z-10 backdrop-blur-md bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={jobSearch}
              onChange={(e) => setJobSearch(e.target.value)}
              placeholder="Search job titles, companies, or cities (e.g., Bengaluru, ML, Razorpay)..."
              className="w-full rounded-lg bg-zinc-900 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          </div>

          <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Jobs
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Group by Company
            </button>
          </div>
        </div>

        {/* Company Group Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {COMPANY_GROUP_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setCompanyGroup(pill.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                companyGroup === pill.id
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Location Scope + India City Quick-Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          {[
            { id: 'India', label: '🇮🇳 India' },
            { id: 'All', label: 'All Locations' },
            { id: 'Global', label: '🌐 US / Global' },
          ].map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setLocationScope(loc.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                locationScope === loc.id
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {loc.label}
            </button>
          ))}

          {locationScope === 'India' && (
            <>
              <span className="text-zinc-700 mx-1">|</span>
              {INDIA_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setIndiaCity(city)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                    indiaCity === city
                      ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                      : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {city}
                </button>
              ))}
            </>
          )}
        </div>

        {/* Experience Level & Freshness Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          <span className="text-[11px] text-zinc-500 mr-1">Freshness:</span>
          {[
            { id: 'all', label: 'All Time' },
            { id: '24h', label: 'Posted <24h' },
            { id: '3d', label: 'Last 3 Days' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFreshnessFilter(f.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                freshnessFilter === f.id
                  ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300'
                  : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
          <span className="text-zinc-700 mx-1">|</span>
          <span className="text-[11px] text-zinc-500 mr-1">Experience:</span>
          {EXPERIENCE_PILLS.map((exp) => (
            <button
              key={exp.id}
              type="button"
              onClick={() => setExpFilter(exp.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                expFilter === exp.id
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {exp.label}
            </button>
          ))}
        </div>

        {/* Role Filters + Add Custom Role */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          {['All Roles', ...DEFAULT_ROLE_FILTERS].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                roleFilter === role
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {role}
            </button>
          ))}

          {customRoles.map((role) => (
            <span
              key={role}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium border ${
                roleFilter === role
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-300'
              }`}
            >
              <button
                type="button"
                onClick={() => setRoleFilter(role)}
                className="cursor-pointer"
              >
                {role}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCustomRole(role)}
                className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                aria-label={`Remove role ${role}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {showAddRole ? (
            <form onSubmit={handleAddCustomRole} className="inline-flex items-center gap-1">
              <input
                type="text"
                value={newRoleInput}
                onChange={(e) => setNewRoleInput(e.target.value)}
                placeholder="e.g., Rust, GenAI"
                autoFocus
                className="w-28 rounded-lg bg-zinc-900 border border-zinc-700 px-2 py-1 text-[11px] text-zinc-100 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-200 cursor-pointer"
              >
                Add
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddRole(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-dashed border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Role
            </button>
          )}
        </div>
      </div>

      {/* Saved Job Views + New Since Last Visit */}
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-zinc-400 mr-1">Saved Views:</span>
          {savedViews.map((view) => (
            <span
              key={view.id}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-[11px] text-zinc-200"
            >
              <button
                type="button"
                onClick={() => {
                  setCompanyGroup(view.companyGroup || 'All');
                  setLocationScope(view.locationScope || 'India');
                  setIndiaCity(view.indiaCity || 'All India');
                  setRoleFilter(view.roleFilter || 'All Roles');
                  setExpFilter(view.expFilter || 'All Exp');
                  setFreshnessFilter(view.freshnessFilter || 'all');
                  setWatchlistOnly(Boolean(view.watchlistOnly));
                  setJobSearch(view.jobSearch || '');
                }}
                className="hover:text-cyan-300 cursor-pointer font-medium"
              >
                {view.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = savedViews.filter((v) => v.id !== view.id);
                  setSavedViews(next);
                  saveSavedJobViews(next);
                }}
                aria-label={`Remove saved view ${view.name}`}
                className="text-zinc-500 hover:text-rose-400 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {showSaveViewForm ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = saveViewName.trim();
                if (!clean) return;
                const next = [
                  ...savedViews,
                  {
                    id: `view-${Date.now()}`,
                    name: clean,
                    companyGroup,
                    locationScope,
                    indiaCity,
                    roleFilter,
                    expFilter,
                    freshnessFilter,
                    watchlistOnly,
                    jobSearch,
                  },
                ];
                setSavedViews(next);
                saveSavedJobViews(next);
                setSaveViewName('');
                setShowSaveViewForm(false);
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="text"
                value={saveViewName}
                onChange={(e) => setSaveViewName(e.target.value)}
                placeholder="View name..."
                autoFocus
                className="w-32 rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1 text-[11px] text-zinc-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 cursor-pointer"
              >
                Pin
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowSaveViewForm(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Save View
            </button>
          )}
        </div>

        {seenLoaded && (() => {
          const unseenCount = filteredJobs.filter((j) => !seenJobIds.has(j.id)).length;
          if (unseenCount === 0) return null;
          return (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-semibold tabular-nums px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {unseenCount} new since last visit
              </span>
              <button
                type="button"
                onClick={async () => {
                  const ids = allCachedJobs.map((j) => j.id);
                  await markJobsAsSeen(ids);
                  setSeenJobIds(new Set([...seenJobIds, ...ids]));
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 cursor-pointer"
              >
                Mark all seen
              </button>
            </div>
          );
        })()}
      </div>

      {onAddWatchlistTag && (
        <WatchlistBar
          watchlist={watchlist}
          onAddTag={onAddWatchlistTag}
          onRemoveTag={onRemoveWatchlistTag}
          showFilterToggle
          watchlistOnly={watchlistOnly}
          onToggleWatchlistOnly={setWatchlistOnly}
        />
      )}

      {/* Main Content: All Jobs vs Group by Company */}
      {viewMode === 'all' ? (
        filteredJobs.length === 0 ? (
          <EmptyStateCard
            icon={Briefcase}
            title="No cached live ATS roles match these filters"
            description="Some companies (like Google, Microsoft, Amazon, TCS, Infosys, Swiggy, Zomato) use Official Portals instead of public JSON APIs — switch to 'Group by Company' to search their official portals directly."
            onRetry={() => setViewMode('grouped')}
            retryLabel="Switch to Group by Company"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredJobs.slice(0, 80).map((job, idx) => {
              const isExpanded = expandedJobIds.has(job.id);
              const isBookmarked = bookmarkedUrls.has(job.applyUrl);
              const bookmarkPayload = {
                id: job.id,
                title: `${job.companyName} — ${job.title}`,
                url: job.applyUrl,
                source: job.companyName,
                publishedAt: job.updatedAt,
                timestamp: Date.parse(job.updatedAt) || Date.now(),
              };

              return (
                <article
                  key={job.id}
                  className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 flex flex-col justify-between gap-3 transition-colors ${
                    idx >= 6 ? 'deferred-card' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {onSelectCompany ? (
                          <button
                            type="button"
                            onClick={() => onSelectCompany(job.companyName)}
                            className="text-xs font-semibold text-zinc-200 hover:text-cyan-300 hover:underline cursor-pointer text-left"
                          >
                            {job.companyName}
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-zinc-200">
                            {job.companyName}
                          </span>
                        )}
                        {seenLoaded && !seenJobIds.has(job.id) && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                            New
                          </span>
                        )}
                        {hiringPulseMap[job.companyId] > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            +{hiringPulseMap[job.companyId]} new today
                            <InfoTooltip text={TOOLTIPS.hiringPulse} />
                          </span>
                        )}
                        {getItemWatchlistHits(job, watchlist).slice(0, 2).map((tag) => (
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
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {job.companyGroup}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-zinc-100 leading-snug">
                      {job.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-300">
                        {job.workMode === 'Remote' ? (
                          <Globe className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <MapPin className="h-3 w-3 text-zinc-400" />
                        )}
                        {job.city} · {job.workMode}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300">
                        <Briefcase className="h-3 w-3" />
                        {job.experienceRequired}
                      </span>
                    </div>

                    {job.descriptionSnippet && !isExpanded && (
                      <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                        {job.descriptionSnippet}
                      </p>
                    )}

                    {isExpanded && (
                      <div className="rounded-lg bg-zinc-950/80 border border-zinc-800 p-3 space-y-2 text-xs text-zinc-300">
                        <div className="text-[11px] text-zinc-400 flex flex-wrap gap-3">
                          <span>Location: {job.location}</span>
                          <span>Exp: {job.experienceRequired}</span>
                          {job.updatedAt && (
                            <span>
                              Updated: {new Date(job.updatedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="leading-relaxed max-h-48 overflow-y-auto">
                          {job.fullDescription || 'Full description available on official apply link.'}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleJobDetails(job.id)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        Details
                      </button>

                      {onToggleBookmark && (
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(bookmarkPayload)}
                          className={`inline-flex items-center gap-1 text-xs cursor-pointer ${
                            isBookmarked
                              ? 'text-amber-300'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Bookmark
                            className={`h-3.5 w-3.5 ${
                              isBookmarked ? 'fill-amber-300' : ''
                            }`}
                          />
                          {isBookmarked ? 'Saved' : 'Save'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {onOpenArticle && (
                        <button
                          type="button"
                          onClick={() => handleReadJd(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-100 cursor-pointer"
                        >
                          Read JD
                        </button>
                      )}
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300"
                      >
                        Apply Official &rarr;
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCompanies.map((company, idx) => {
            const companyEntry = jobsCache.companies?.[company.id];
            const companyJobs = (companyEntry?.jobs || []).filter(
              (j) =>
                matchesRoleKeyword(j.title, roleFilter) &&
                (expFilter === 'All Exp' || j.experienceBucket === expFilter)
            );
            const activeRoleKeyword =
              roleFilter === 'All Roles' ? effectiveSearch : roleFilter;
            const officialSearchUrl = buildOfficialPortalSearchUrl(
              company,
              activeRoleKeyword
            );

            return (
              <div
                key={company.id}
                className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-4 flex flex-col justify-between gap-3 transition-colors ${
                  idx >= 6 ? 'deferred-card' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                        {company.name}
                      </h3>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {company.companyGroup}
                      </div>
                    </div>
                    {company.ats === 'official' ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 shrink-0">
                        Official Portal
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {hiringPulseMap[company.id] > 0 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            +{hiringPulseMap[company.id]} new today
                          </span>
                        )}
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {companyJobs.length} Roles
                        </span>
                      </div>
                    )}
                  </div>

                  {company.indiaHubs?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {company.indiaHubs.map((hub) => (
                        <span
                          key={hub}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800"
                        >
                          {hub}
                        </span>
                      ))}
                    </div>
                  )}

                  {company.ats !== 'official' && companyJobs.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {companyJobs.slice(0, 3).map((j) => (
                        <a
                          key={j.id}
                          href={j.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-lg bg-zinc-950/70 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 truncate"
                        >
                          {j.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={officialSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 py-2 text-xs font-medium text-zinc-200 transition-colors"
                >
                  {company.ats === 'official'
                    ? 'Search Selected Role on Official Portal'
                    : 'Official Careers Portal'}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
