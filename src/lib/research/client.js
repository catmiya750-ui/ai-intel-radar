export async function searchOpenAccessResearch({
  q,
  type = 'all',
  year = '',
  oa = false,
  source = 'all',
  page = 1,
} = {}) {
  const params = new URLSearchParams({
    q: String(q || '').trim(),
    type,
    oa: oa ? 'true' : 'false',
    source,
    page: String(page),
  });
  if (year) params.set('year', String(year));

  const res = await fetch(`/api/research/search?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Research search failed (HTTP ${res.status})`);
  }
  return data;
}

export async function resolveOpenAccessCopy({ doi = '', arxiv = '', title = '' } = {}) {
  const params = new URLSearchParams();
  if (doi) params.set('doi', doi);
  if (arxiv) params.set('arxiv', arxiv);
  if (title) params.set('title', title);

  const res = await fetch(`/api/research/resolve?${params.toString()}`);
  if (!res.ok) {
    return { url: '', format: 'none', license: 'Unknown', landingUrl: '' };
  }
  return res.json();
}

export async function fetchOpenAccessFulltext({ url, license = 'Open Access' } = {}) {
  const params = new URLSearchParams({ url, license });
  const res = await fetch(`/api/research/fulltext?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not load open-access full text.');
  }
  return data;
}
