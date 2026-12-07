import { AI_LABS_DIRECTORY } from '../constants/aiLabsDirectory';
import { JOB_PORTALS_CONFIG } from '../constants/jobPortalsConfig';
import { STARTUPS_DIRECTORY } from '../constants/startupsDirectory';

const COMPANY_CATALOG = (() => {
  const map = new Map();

  for (const lab of AI_LABS_DIRECTORY) {
    map.set(lab.name.toLowerCase(), {
      name: lab.name,
      tag: `${lab.country || 'Global'} · AI Lab`,
      focus: lab.focus || '',
      website: lab.website || '',
      keywords: [lab.name, ...(lab.matchKeywords || [])],
    });
  }

  for (const portal of JOB_PORTALS_CONFIG) {
    const key = portal.name.toLowerCase();
    const prev = map.get(key);
    map.set(key, {
      name: prev?.name || portal.name,
      tag: prev?.tag || portal.companyGroup || 'Tech Company',
      focus: prev?.focus || '',
      website: prev?.website || portal.officialCareersUrl || '',
      keywords: Array.from(new Set([...(prev?.keywords || []), portal.name])),
    });
  }

  for (const startup of STARTUPS_DIRECTORY) {
    const key = startup.name.toLowerCase();
    const prev = map.get(key);
    map.set(key, {
      name: prev?.name || startup.name,
      tag: prev?.tag || `${startup.country || ''} · ${startup.sector || 'Startup'}`,
      focus: prev?.focus || startup.funding?.totalRaised || '',
      website: prev?.website || startup.website || '',
      keywords: Array.from(new Set([...(prev?.keywords || []), startup.name])),
    });
  }

  return Array.from(map.values());
})();

const COMPANY_MATCHERS = COMPANY_CATALOG.map((entry) => {
  const escaped = entry.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    ...entry,
    regex: new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i'),
  };
});

export function getCompanyMeta(companyName = '') {
  const clean = String(companyName || '').trim().toLowerCase();
  if (!clean) return null;
  return (
    COMPANY_CATALOG.find(
      (c) =>
        c.name.toLowerCase() === clean ||
        clean.includes(c.name.toLowerCase()) ||
        c.name.toLowerCase().includes(clean)
    ) || {
      name: companyName,
      tag: 'Company',
      focus: '',
      website: '',
      keywords: [companyName],
    }
  );
}

export function extractMentionedCompanies(text = '', limit = 2) {
  if (!text) return [];
  const padded = ` ${String(text)} `;
  const hits = [];
  for (const entry of COMPANY_MATCHERS) {
    if (entry.regex.test(padded)) {
      hits.push(entry.name);
      if (hits.length >= limit) break;
    }
  }
  return hits;
}
