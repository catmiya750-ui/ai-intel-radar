import { fetchSinglePortalJobs } from './jobsFetcher';

function titleCaseSlug(slug = '') {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function parseCareerPortalUrl(rawUrl, companyNameOverride = '') {
  const trimmed = (rawUrl || '').trim();
  const parsed = new URL(trimmed);
  const host = parsed.hostname.toLowerCase();
  const pathParts = parsed.pathname.split('/').filter(Boolean);

  let ats = 'official';
  let slugOrEndpoint = trimmed;
  let inferredName = companyNameOverride.trim();

  // 1. Greenhouse: boards.greenhouse.io/{slug} or job-boards.greenhouse.io/{slug}
  if (
    (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') &&
    pathParts[0]
  ) {
    ats = 'greenhouse';
    slugOrEndpoint = pathParts[0];
    inferredName = inferredName || titleCaseSlug(pathParts[0]);
  }
  // 2. Lever: jobs.lever.co/{slug}
  else if (host === 'jobs.lever.co' && pathParts[0]) {
    ats = 'lever';
    slugOrEndpoint = pathParts[0];
    inferredName = inferredName || titleCaseSlug(pathParts[0]);
  }
  // 3. Ashby: jobs.ashbyhq.com/{slug}
  else if (host === 'jobs.ashbyhq.com' && pathParts[0]) {
    ats = 'ashby';
    slugOrEndpoint = pathParts[0];
    inferredName = inferredName || titleCaseSlug(pathParts[0]);
  }
  // 4. SmartRecruiters: careers.smartrecruiters.com/{slug}
  else if (host === 'careers.smartrecruiters.com' && pathParts[0]) {
    ats = 'smartrecruiters';
    slugOrEndpoint = pathParts[0];
    inferredName = inferredName || titleCaseSlug(pathParts[0]);
  }
  // 5. Workday: *.myworkdayjobs.com/*
  else if (host.endsWith('.myworkdayjobs.com')) {
    ats = 'workday';
    const tenant = host.split('.')[0];
    if (trimmed.includes('/wday/cxs/')) {
      slugOrEndpoint = trimmed;
    } else {
      const site = pathParts.find((p) => !/^[a-z]{2}-[A-Z]{2}$/.test(p)) || 'External';
      slugOrEndpoint = `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
    }
    inferredName = inferredName || titleCaseSlug(tenant);
  } else {
    inferredName =
      inferredName ||
      titleCaseSlug(host.replace(/^www\./, '').split('.')[0] || 'Custom Company');
  }

  return {
    id: `custom-portal-${Date.now()}`,
    name: inferredName,
    companyGroup: 'Custom Portals',
    ats,
    slugOrEndpoint,
    companyPortalUrl: trimmed,
    indiaHubs: ['Bengaluru', 'Remote India'],
  };
}

export async function testAndFetchCustomPortal(rawUrl, companyNameOverride = '') {
  const company = parseCareerPortalUrl(rawUrl, companyNameOverride);
  if (company.ats === 'official') {
    return {
      company,
      jobs: [],
      message: `Saved ${company.name} as an Official Portal link.`,
    };
  }

  try {
    const jobs = await fetchSinglePortalJobs(company);
    return {
      company,
      jobs,
      message: `Added ${company.name} — ${jobs.length} open roles loaded`,
    };
  } catch {
    // Graceful fallback: save as official portal if live endpoint failed
    const fallbackCompany = { ...company, ats: 'official', slugOrEndpoint: company.companyPortalUrl };
    return {
      company: fallbackCompany,
      jobs: [],
      message: `Saved ${company.name} as an Official Careers Portal link.`,
    };
  }
}
