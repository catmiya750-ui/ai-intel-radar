import { JOB_PORTALS_CONFIG } from '../constants/jobPortalsConfig';

export const JOBS_CACHE_V2_KEY = 'jobs_cache_v2';
export const CUSTOM_ROLES_STORAGE_KEY = 'ai_tech_intel_custom_roles_v1';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const PORTAL_TIMEOUT_MS = 8000;
const BATCH_SIZE = 4;

export function loadJobsCacheV2() {
  try {
    const raw = localStorage.getItem(JOBS_CACHE_V2_KEY);
    if (!raw) return { companies: {}, updatedAt: 0 };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? { companies: parsed.companies || {}, updatedAt: parsed.updatedAt || 0 }
      : { companies: {}, updatedAt: 0 };
  } catch {
    return { companies: {}, updatedAt: 0 };
  }
}

export function saveJobsCacheV2(cache) {
  try {
    localStorage.setItem(JOBS_CACHE_V2_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomRoles() {
  try {
    const raw = localStorage.getItem(CUSTOM_ROLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomRoles(roles) {
  try {
    localStorage.setItem(CUSTOM_ROLES_STORAGE_KEY, JSON.stringify(roles));
  } catch {
    // Ignore
  }
}

export async function hydrateFromStaticFeedIfNewer(currentCache) {
  try {
    const res = await fetch('/data/jobs_feed.json');
    if (!res.ok) return currentCache;
    const staticFeed = await res.json();
    if (
      staticFeed?.companies &&
      (staticFeed.updatedAt || 0) > (currentCache.updatedAt || 0)
    ) {
      const merged = {
        companies: { ...currentCache.companies, ...staticFeed.companies },
        updatedAt: staticFeed.updatedAt,
      };
      saveJobsCacheV2(merged);
      return merged;
    }
  } catch {
    // Static feed is optional
  }
  return currentCache;
}

async function fetchViaJobsProxy(targetUrl, { method = 'GET', headers = {}, body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PORTAL_TIMEOUT_MS);

  try {
    const proxyRes = await fetch('/api/jobs-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUrl, method, headers, body }),
      signal: controller.signal,
    });
    if (proxyRes.status !== 404) {
      return proxyRes;
    }
    return await fetch(targetUrl, {
      method,
      headers,
      body: body !== undefined && method !== 'GET' ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function isIndiaLocation(location = '', indiaHubs = []) {
  const loc = location.toLowerCase();
  if (
    /\b(india|bengaluru|bangalore|chennai|hyderabad|pune|mumbai|delhi|ncr|noida|gurgaon|gurugram)\b/i.test(
      loc
    )
  ) {
    return true;
  }
  return indiaHubs.some((hub) => loc.includes(hub.toLowerCase()));
}

async function fetchSinglePortalJobs(company) {
  if (company.ats === 'greenhouse') {
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
      company.slugOrEndpoint
    )}/jobs`;
    const res = await fetchViaJobsProxy(url, { method: 'GET' });
    if (!res.ok) throw new Error(`Greenhouse HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    return list.slice(0, 60).map((j) => {
      const loc = j.location?.name || 'Remote / Unspecified';
      return {
        id: `${company.id}-gh-${j.id}`,
        companyId: company.id,
        companyName: company.name,
        companyGroup: company.companyGroup,
        companyPortalUrl: company.companyPortalUrl,
        title: j.title || 'Untitled Role',
        location: loc,
        isIndia: isIndiaLocation(loc, company.indiaHubs),
        applyUrl: j.absolute_url || company.companyPortalUrl,
        updatedAt: j.updated_at || '',
      };
    });
  }

  if (company.ats === 'lever') {
    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(
      company.slugOrEndpoint
    )}?mode=json`;
    const res = await fetchViaJobsProxy(url, { method: 'GET' });
    if (!res.ok) throw new Error(`Lever HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : [];
    return list.slice(0, 60).map((j) => {
      const loc = j.categories?.location || 'Remote / Unspecified';
      return {
        id: `${company.id}-lv-${j.id}`,
        companyId: company.id,
        companyName: company.name,
        companyGroup: company.companyGroup,
        companyPortalUrl: company.companyPortalUrl,
        title: j.text || 'Untitled Role',
        location: loc,
        isIndia: isIndiaLocation(loc, company.indiaHubs),
        applyUrl: j.hostedUrl || company.companyPortalUrl,
        updatedAt: j.createdAt ? new Date(j.createdAt).toISOString() : '',
      };
    });
  }

  if (company.ats === 'smartrecruiters') {
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
      company.slugOrEndpoint
    )}/postings?limit=50`;
    const res = await fetchViaJobsProxy(url, { method: 'GET' });
    if (!res.ok) throw new Error(`SmartRecruiters HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.content) ? data.content : [];
    return list.map((j) => {
      const loc = [j.location?.city, j.location?.country]
        .filter(Boolean)
        .join(', ') || 'Global';
      return {
        id: `${company.id}-sr-${j.id}`,
        companyId: company.id,
        companyName: company.name,
        companyGroup: company.companyGroup,
        companyPortalUrl: company.companyPortalUrl,
        title: j.name || 'Untitled Role',
        location: loc,
        isIndia: isIndiaLocation(loc, company.indiaHubs),
        applyUrl: `https://jobs.smartrecruiters.com/${company.slugOrEndpoint}/${j.id}`,
        updatedAt: j.releasedDate || '',
      };
    });
  }

  if (company.ats === 'workday') {
    const res = await fetchViaJobsProxy(company.slugOrEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: {
        appliedFacets: {},
        limit: 20,
        offset: 0,
        searchText: '',
      },
    });
    if (!res.ok) throw new Error(`Workday HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.jobPostings) ? data.jobPostings : [];
    const origin = new URL(company.slugOrEndpoint).origin;
    const siteSegment = company.slugOrEndpoint.split('/wday/cxs/')[1]?.split('/')[1] || '';

    return list.map((j, idx) => {
      const loc = j.locationsText || 'Global';
      const externalPath = j.externalPath || '';
      const applyUrl = externalPath
        ? `${origin}/en-US/${siteSegment}${externalPath}`
        : company.companyPortalUrl;
      return {
        id: `${company.id}-wd-${idx}-${externalPath}`,
        companyId: company.id,
        companyName: company.name,
        companyGroup: company.companyGroup,
        companyPortalUrl: company.companyPortalUrl,
        title: j.title || 'Untitled Role',
        location: loc,
        isIndia: isIndiaLocation(loc, company.indiaHubs),
        applyUrl,
        updatedAt: j.postedOn || '',
      };
    });
  }

  return [];
}

/**
 * Cache-First Staggered Batched Fetching (4 companies per batch, 6h per-company TTL).
 */
export async function syncLiveJobPortals({ force = false, onProgress } = {}) {
  let cache = await hydrateFromStaticFeedIfNewer(loadJobsCacheV2());
  const now = Date.now();

  const livePortals = JOB_PORTALS_CONFIG.filter((c) => c.ats !== 'official');
  const stalePortals = livePortals.filter((c) => {
    if (force) return true;
    const entry = cache.companies?.[c.id];
    if (!entry || !entry.lastFetchedAt) return true;
    return now - entry.lastFetchedAt > SIX_HOURS_MS;
  });

  if (stalePortals.length === 0) {
    onProgress?.({ completed: livePortals.length, total: livePortals.length, cache });
    return cache;
  }

  let completed = livePortals.length - stalePortals.length;
  const total = livePortals.length;

  onProgress?.({ completed, total, cache });

  for (let i = 0; i < stalePortals.length; i += BATCH_SIZE) {
    const batch = stalePortals.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((company) => fetchSinglePortalJobs(company))
    );

    const nextCompanies = { ...cache.companies };
    settled.forEach((res, idx) => {
      const company = batch[idx];
      const prevEntry = nextCompanies[company.id];
      if (res.status === 'fulfilled') {
        nextCompanies[company.id] = {
          jobs: res.value,
          lastFetchedAt: Date.now(),
          error: null,
        };
      } else {
        // Stale-while-revalidate: keep previous cached jobs quietly
        nextCompanies[company.id] = {
          jobs: prevEntry?.jobs || [],
          lastFetchedAt: prevEntry?.lastFetchedAt || Date.now(),
          error: res.reason?.message || 'Portal unavailable',
        };
      }
      completed += 1;
    });

    cache = {
      companies: nextCompanies,
      updatedAt: Date.now(),
    };
    saveJobsCacheV2(cache);
    onProgress?.({ completed, total, cache });
  }

  return cache;
}

export function flattenCachedJobs(cache) {
  const all = [];
  const companies = cache?.companies || {};
  for (const entry of Object.values(companies)) {
    if (Array.isArray(entry?.jobs)) {
      all.push(...entry.jobs);
    }
  }
  return all;
}
