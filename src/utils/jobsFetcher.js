import { JOB_PORTALS_CONFIG } from '../constants/jobPortalsConfig';
import { extractSkillsFromText } from '../services/skillExtractor';
import { saveDemandSnapshot } from '../services/articlesDB';

export const JOBS_CACHE_V2_KEY = 'jobs_cache_v2';
export const CUSTOM_ROLES_STORAGE_KEY = 'ai_tech_intel_custom_roles_v1';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const PORTAL_TIMEOUT_MS = 8000;
const BATCH_SIZE = 4;

const KNOWN_CITIES = [
  { match: /\b(bengaluru|bangalore)\b/i, city: 'Bengaluru' },
  { match: /\bchennai\b/i, city: 'Chennai' },
  { match: /\bhyderabad\b/i, city: 'Hyderabad' },
  { match: /\bpune\b/i, city: 'Pune' },
  { match: /\bmumbai\b/i, city: 'Mumbai' },
  { match: /\b(delhi|ncr|noida|gurgaon|gurugram)\b/i, city: 'Delhi NCR' },
  { match: /\blondon\b/i, city: 'London' },
  { match: /\b(san francisco|sf)\b/i, city: 'San Francisco' },
  { match: /\b(new york|nyc)\b/i, city: 'New York' },
  { match: /\bseattle\b/i, city: 'Seattle' },
  { match: /\btokyo\b/i, city: 'Tokyo' },
  { match: /\bseoul\b/i, city: 'Seoul' },
];

export function stripHtmlTags(html = '') {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCityAndWorkMode(location = '') {
  const loc = location || '';
  let workMode = 'On-site';
  if (/\bremote\b/i.test(loc)) workMode = 'Remote';
  else if (/\bhybrid\b/i.test(loc)) workMode = 'Hybrid';

  let city = '';
  for (const entry of KNOWN_CITIES) {
    if (entry.match.test(loc)) {
      city = entry.city;
      break;
    }
  }
  if (!city) {
    city =
      loc
        .split(',')[0]
        .replace(/\(.*?\)/g, '')
        .trim() || (workMode === 'Remote' ? 'Remote' : 'Global');
  }

  return { city, workMode };
}

export function parseExperienceInfo(title = '', description = '') {
  const combined = `${title} ${description}`;

  // 1. Regex range: e.g. "0-2 years", "3–5 yrs", "2+ years of experience"
  const rangeMatch = combined.match(
    /\b(\d{1,2})\s*[-–to]+\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i
  );
  if (rangeMatch) {
    const minY = Number(rangeMatch[1]);
    const maxY = Number(rangeMatch[2]);
    const label = `${minY}–${maxY} yrs`;
    const bucket =
      maxY <= 2 ? '0–2 yrs' : minY >= 5 ? '5+ yrs' : '2–5 yrs';
    return { experienceRequired: label, experienceBucket: bucket };
  }

  const plusMatch = combined.match(
    /\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+experience)?\b/i
  );
  if (plusMatch) {
    const yrs = Number(plusMatch[1]);
    const label = `${yrs}+ yrs`;
    const bucket =
      yrs <= 2 ? '0–2 yrs' : yrs >= 5 ? '5+ yrs' : '2–5 yrs';
    return { experienceRequired: label, experienceBucket: bucket };
  }

  // 2. Title keyword fallback
  if (/\b(intern|internship)\b/i.test(title)) {
    return { experienceRequired: 'Intern', experienceBucket: 'Intern' };
  }
  if (/\b(junior|jr\.?|entry|associate|new grad|fresher)\b/i.test(title)) {
    return { experienceRequired: '0–2 yrs (Entry)', experienceBucket: '0–2 yrs' };
  }
  if (/\b(senior|sr\.?|staff|principal|lead|architect|manager|director)\b/i.test(title)) {
    return { experienceRequired: '5+ yrs (Senior)', experienceBucket: '5+ yrs' };
  }

  return { experienceRequired: 'Not specified', experienceBucket: 'Unspecified' };
}

function buildNormalizedJob(base, rawDescription = '') {
  const { city, workMode } = parseExperienceLocation(base.location);
  const fullDescription = stripHtmlTags(rawDescription);
  const descriptionSnippet =
    fullDescription.length > 170
      ? `${fullDescription.slice(0, 170).trimEnd()}...`
      : fullDescription;
  const { experienceRequired, experienceBucket } = parseExperienceInfo(
    base.title,
    fullDescription
  );

  const requiredSkills = extractSkillsFromText(
    `${base.title || ''} ${fullDescription}`
  );

  return {
    ...base,
    city,
    workMode,
    experienceRequired,
    experienceBucket,
    description: fullDescription,
    descriptionSnippet,
    fullDescription,
    requiredSkills,
  };
}

function parseExperienceLocation(loc) {
  return parseCityAndWorkMode(loc);
}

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

export async function fetchSinglePortalJobs(company) {
  if (company.ats === 'greenhouse') {
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
      company.slugOrEndpoint
    )}/jobs?content=true`;
    const res = await fetchViaJobsProxy(url, { method: 'GET' });
    if (!res.ok) throw new Error(`Greenhouse HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    return list.slice(0, 60).map((j) => {
      const loc = j.location?.name || 'Remote / Unspecified';
      return buildNormalizedJob(
        {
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
        },
        j.content || ''
      );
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
      return buildNormalizedJob(
        {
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
        },
        j.descriptionPlain || j.description || ''
      );
    });
  }

  if (company.ats === 'ashby') {
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
      company.slugOrEndpoint
    )}`;
    const res = await fetchViaJobsProxy(url, { method: 'GET' });
    if (!res.ok) throw new Error(`Ashby HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    return list.slice(0, 60).map((j) => {
      const loc = j.location || (j.isRemote ? 'Remote' : 'Unspecified');
      return buildNormalizedJob(
        {
          id: `${company.id}-ash-${j.id}`,
          companyId: company.id,
          companyName: company.name,
          companyGroup: company.companyGroup,
          companyPortalUrl: company.companyPortalUrl,
          title: j.title || 'Untitled Role',
          location: loc,
          isIndia: isIndiaLocation(loc, company.indiaHubs),
          applyUrl: j.jobUrl || company.companyPortalUrl,
          updatedAt: j.publishedAt || '',
        },
        j.descriptionPlain || j.descriptionHtml || ''
      );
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
      const loc =
        [j.location?.city, j.location?.country].filter(Boolean).join(', ') ||
        'Global';
      return buildNormalizedJob(
        {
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
        },
        j.department?.label || ''
      );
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
    const siteSegment =
      company.slugOrEndpoint.split('/wday/cxs/')[1]?.split('/')[1] || '';

    return list.map((j, idx) => {
      const loc = j.locationsText || 'Global';
      const externalPath = j.externalPath || '';
      const applyUrl = externalPath
        ? `${origin}/en-US/${siteSegment}${externalPath}`
        : company.companyPortalUrl;
      return buildNormalizedJob(
        {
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
        },
        (j.bulletFields || []).join(' · ')
      );
    });
  }

  return [];
}

/**
 * Cache-First Staggered Batched Fetching (4 companies per batch, 6h per-company TTL).
 */
export async function syncLiveJobPortals({
  force = false,
  customJobPortals = [],
  onProgress,
} = {}) {
  let cache = await hydrateFromStaticFeedIfNewer(loadJobsCacheV2());
  const now = Date.now();

  const allPortals = [...JOB_PORTALS_CONFIG, ...(customJobPortals || [])];
  const livePortals = allPortals.filter((c) => c.ats !== 'official');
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
      all.push(...entry.jobs.map((j) =>
        Array.isArray(j.requiredSkills)
          ? j
          : {
              ...j,
              requiredSkills: extractSkillsFromText(
                `${j.title || ''} ${j.fullDescription || j.description || ''}`
              ),
            }
      ));
    }
  }
  return all;
}

export function getIsoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export async function recordWeeklyDemandSnapshot(jobs = [], targetProfile = {}) {
  const role = (targetProfile?.targetRole || 'All').trim();
  const city = (targetProfile?.targetCity || 'All').trim();
  const weekKey = getIsoWeekKey();
  const counts = {};

  for (const job of jobs) {
    const skills =
      Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0
        ? job.requiredSkills
        : extractSkillsFromText(
            `${job.title || ''} ${job.fullDescription || job.description || ''}`
          );
    for (const sid of skills) {
      counts[sid] = (counts[sid] || 0) + 1;
    }
  }

  const snapshot = {
    id: `${weekKey}::${role.toLowerCase()}::${city.toLowerCase()}`,
    capturedAt: new Date().toISOString(),
    weekKey,
    role,
    city,
    counts,
    totalJobsScanned: jobs.length,
  };

  await saveDemandSnapshot(snapshot).catch(() => {});
  return snapshot;
}

/**
 * Lazily fetches full descriptions for up to top 25 target-role jobs from
 * SmartRecruiters when only title/department was returned in list view.
 */
export async function hydrateTopTargetJobDescriptions(
  cache,
  targetRole = '',
  limit = 25
) {
  const roleTerms = targetRole
    .toLowerCase()
    .split(/[\s/,&-]+/)
    .filter((t) => t.length >= 2);

  const candidates = [];
  for (const [companyId, entry] of Object.entries(cache?.companies || {})) {
    for (const job of entry?.jobs || []) {
      const hasRichDesc = (job.fullDescription || '').length > 140;
      const matchesRole =
        roleTerms.length === 0 ||
        roleTerms.some((t) => (job.title || '').toLowerCase().includes(t));
      if (!hasRichDesc && matchesRole && String(job.id).includes('-sr-')) {
        candidates.push({ companyId, job });
      }
    }
  }

  const slice = candidates.slice(0, limit);
  if (slice.length === 0) return cache;

  const updatedCompanies = { ...cache.companies };
  for (let i = 0; i < slice.length; i += 3) {
    const batch = slice.slice(i, i + 3);
    await Promise.allSettled(
      batch.map(async ({ companyId, job }) => {
        const parts = String(job.applyUrl || '').split('/');
        const postingId = parts[parts.length - 1];
        const slug = parts[parts.length - 2];
        if (!slug || !postingId) return;
        const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
          slug
        )}/postings/${encodeURIComponent(postingId)}`;
        const res = await fetchViaJobsProxy(url, { method: 'GET' });
        if (!res.ok) return;
        const detail = await res.json();
        const sections = Object.values(detail?.jobAd?.sections || {})
          .map((s) => s?.text || '')
          .join(' ');
        const plain = stripHtmlTags(sections);
        if (!plain) return;

        const nextSkills = extractSkillsFromText(`${job.title} ${plain}`);
        const companyJobs = (updatedCompanies[companyId]?.jobs || []).map((j) =>
          j.id === job.id
            ? {
                ...j,
                description: plain,
                fullDescription: plain,
                descriptionSnippet:
                  plain.length > 170 ? `${plain.slice(0, 170).trimEnd()}...` : plain,
                requiredSkills: nextSkills,
              }
            : j
        );
        updatedCompanies[companyId] = {
          ...updatedCompanies[companyId],
          jobs: companyJobs,
        };
      })
    );
  }

  const nextCache = { ...cache, companies: updatedCompanies, updatedAt: Date.now() };
  saveJobsCacheV2(nextCache);
  return nextCache;
}
