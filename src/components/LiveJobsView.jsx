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
  loadCustomRoles,
  loadJobsCacheV2,
  saveCustomRoles,
  syncLiveJobPortals,
} from '../utils/jobsFetcher';
import EmptyStateCard from './EmptyStateCard';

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

export default function LiveJobsView({ globalSearchQuery = '' }) {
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
  const [customRoles, setCustomRoles] = useState(() => loadCustomRoles());
  const [newRoleInput, setNewRoleInput] = useState('');
  const [showAddRole, setShowAddRole] = useState(false);
  const [jobSearch, setJobSearch] = useState('');
  const [viewMode, setViewMode] = useState('all'); // 'all' | 'grouped'

  const runSync = async (force = false) => {
    setSyncProgress((prev) => ({ ...prev, syncing: true }));
    try {
      const updated = await syncLiveJobPortals({
        force,
        onProgress: ({ completed, total, cache }) => {
          setJobsCache(cache);
          setSyncProgress({ completed, total, syncing: completed < total });
        },
      });
      setJobsCache(updated);
    } finally {
      setSyncProgress((prev) => ({ ...prev, syncing: false }));
    }
  };

  useEffect(() => {
    runSync(false);
  }, []);

  const allCachedJobs = useMemo(() => flattenCachedJobs(jobsCache), [jobsCache]);

  const effectiveSearch = (jobSearch || globalSearchQuery).trim().toLowerCase();

  const filteredJobs = useMemo(() => {
    return allCachedJobs.filter((job) => {
      if (companyGroup !== 'All' && job.companyGroup !== companyGroup) return false;

      if (locationScope === 'India') {
        if (!job.isIndia) return false;
        if (indiaCity !== 'All India') {
          const locLower = (job.location || '').toLowerCase();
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

      if (!matchesRoleKeyword(job.title, roleFilter)) return false;

      if (effectiveSearch) {
        return (
          job.title?.toLowerCase().includes(effectiveSearch) ||
          job.companyName?.toLowerCase().includes(effectiveSearch) ||
          job.location?.toLowerCase().includes(effectiveSearch)
        );
      }

      return true;
    });
  }, [
    allCachedJobs,
    companyGroup,
    locationScope,
    indiaCity,
    roleFilter,
    effectiveSearch,
  ]);

  const filteredCompanies = useMemo(() => {
    return JOB_PORTALS_CONFIG.filter((c) => {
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
  }, [companyGroup, locationScope, indiaCity, effectiveSearch]);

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

  return (
    <div className="space-y-5">
      {/* Status & Force Refresh Bar */}
      <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5">
            <Briefcase className="h-4 w-4 text-emerald-400" />
            Live MNC &amp; Startup Jobs
          </span>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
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
        {/* Search + View Switcher */}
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
        <div className="flex flex-wrap items-center gap-1.5">
          {COMPANY_GROUP_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setCompanyGroup(pill.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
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
            {filteredJobs.slice(0, 80).map((job) => (
              <article
                key={job.id}
                className="rounded-xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-zinc-100">
                      {job.companyName}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {job.companyGroup}
                    </span>
                  </div>
                  <h3 className="text-sm font-medium text-zinc-100 leading-snug">
                    {job.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <MapPin className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">{job.location}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <a
                    href={job.companyPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Official Portal <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300"
                  >
                    Apply Now &rarr;
                  </a>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCompanies.map((company) => {
            const companyEntry = jobsCache.companies?.[company.id];
            const companyJobs = (companyEntry?.jobs || []).filter((j) =>
              matchesRoleKeyword(j.title, roleFilter)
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
                className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 flex flex-col justify-between gap-3"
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
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                        {companyJobs.length} Roles
                      </span>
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
