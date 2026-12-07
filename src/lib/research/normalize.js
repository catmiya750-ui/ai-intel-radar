export function normalizeDoi(raw = '') {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

export function extractArxivId(raw = '') {
  if (!raw || typeof raw !== 'string') return '';
  const match = raw.match(/(\d{4}\.\d{4,5})(?:v\d+)?/);
  if (match) return match[1];
  const oldMatch = raw.match(/arxiv\.org\/(?:abs|pdf|html)\/([a-z-]+\/\d{7})/i);
  return oldMatch ? oldMatch[1] : '';
}

function decodeXmlEntities(text = '') {
  return String(text)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function reconstructOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const pairs = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      pairs.push([pos, word]);
    }
  }
  if (pairs.length === 0) return '';
  pairs.sort((a, b) => a[0] - b[0]);
  return pairs.map((p) => p[1]).join(' ').trim();
}

function mapOpenAlexType(oaType = '') {
  const t = String(oaType).toLowerCase();
  if (t === 'preprint') return 'preprint';
  if (t === 'dataset') return 'dataset';
  if (t === 'software') return 'code';
  return 'paper';
}

export function normalizeOpenAlexWork(work = {}) {
  const doi = normalizeDoi(work.doi || work.ids?.doi || '');
  const arxivUrl = work.ids?.arxiv || '';
  const arxivId = extractArxivId(arxivUrl || work.primary_location?.landing_page_url || '');
  const oa = work.open_access || {};
  const bestLoc = work.best_oa_location || work.primary_location || {};

  const pdfUrl = bestLoc.pdf_url || oa.oa_url || '';
  const landingUrl =
    bestLoc.landing_page_url ||
    (doi ? `https://doi.org/${doi}` : work.id || '');
  const fullTextUrl = pdfUrl || (oa.is_oa ? oa.oa_url || landingUrl : '');
  const format = fullTextUrl
    ? /\.pdf(?:$|\?)/i.test(fullTextUrl)
      ? 'pdf'
      : 'html'
    : 'none';

  const authors = (work.authorships || [])
    .map((a) => a?.author?.display_name)
    .filter(Boolean)
    .slice(0, 8);

  const licenseRaw = bestLoc.license || (oa.is_oa ? 'Open Access' : 'Unknown');

  return {
    id: doi ? `doi:${doi}` : arxivId ? `arxiv:${arxivId}` : `openalex:${work.id || work.title}`,
    doi: doi || null,
    arxivId: arxivId || null,
    title: String(work.display_name || work.title || 'Untitled').trim(),
    authors,
    year: Number(work.publication_year) || null,
    type: mapOpenAlexType(work.type),
    source: 'openalex',
    abstract: reconstructOpenAlexAbstract(work.abstract_inverted_index),
    license: String(licenseRaw).toUpperCase().startsWith('CC')
      ? String(licenseRaw).toUpperCase()
      : licenseRaw,
    isOpenAccess: Boolean(oa.is_oa),
    fullTextUrl: fullTextUrl || '',
    pdfUrl: pdfUrl || '',
    format,
    landingUrl,
    citations: Number(work.cited_by_count) || 0,
  };
}

export function normalizeArxivAtomXml(xmlText = '') {
  if (!xmlText || typeof xmlText !== 'string') return [];
  const entries = xmlText.match(/<entry>[\s\S]*?<\/entry>/gi) || [];

  return entries.map((entry) => {
    const rawId = (entry.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || '').trim();
    const arxivId = extractArxivId(rawId);
    const title = decodeXmlEntities(entry.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || 'Untitled');
    const abstract = decodeXmlEntities(entry.match(/<summary>([\s\S]*?)<\/summary>/i)?.[1] || '');
    const published = entry.match(/<published>([\s\S]*?)<\/published>/i)?.[1] || '';
    const yearMatch = published.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : null;
    const doi = normalizeDoi(entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/i)?.[1] || '');

    const authorMatches = entry.match(/<author>[\s\S]*?<\/author>/gi) || [];
    const authors = authorMatches
      .map((a) => decodeXmlEntities(a.match(/<name>([\s\S]*?)<\/name>/i)?.[1] || ''))
      .filter(Boolean)
      .slice(0, 8);

    const landingUrl = arxivId ? `https://arxiv.org/abs/${arxivId}` : rawId;
    const htmlUrl = arxivId ? `https://arxiv.org/html/${arxivId}` : landingUrl;
    const pdfUrl = arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : '';

    return {
      id: doi ? `doi:${doi}` : arxivId ? `arxiv:${arxivId}` : `arxiv:${rawId}`,
      doi: doi || null,
      arxivId: arxivId || null,
      title,
      authors,
      year,
      type: 'preprint',
      source: 'arxiv',
      abstract,
      license: 'arXiv',
      isOpenAccess: true,
      fullTextUrl: htmlUrl,
      pdfUrl,
      format: 'html',
      landingUrl,
      citations: 0,
    };
  });
}

export function normalizeSemanticScholarPaper(paper = {}) {
  const ext = paper.externalIds || {};
  const doi = normalizeDoi(ext.DOI || '');
  const arxivId = extractArxivId(ext.ArXiv || '');
  const pdfUrl = paper.openAccessPdf?.url || '';
  const landingUrl = doi
    ? `https://doi.org/${doi}`
    : arxivId
    ? `https://arxiv.org/abs/${arxivId}`
    : paper.url || `https://www.semanticscholar.org/paper/${paper.paperId || ''}`;

  const fullTextUrl = pdfUrl || (arxivId ? `https://arxiv.org/html/${arxivId}` : '');
  const format = fullTextUrl
    ? /\.pdf(?:$|\?)/i.test(fullTextUrl)
      ? 'pdf'
      : 'html'
    : 'none';

  return {
    id: doi
      ? `doi:${doi}`
      : arxivId
      ? `arxiv:${arxivId}`
      : `s2:${paper.paperId || paper.title}`,
    doi: doi || null,
    arxivId: arxivId || null,
    title: String(paper.title || 'Untitled').trim(),
    authors: (paper.authors || []).map((a) => a?.name).filter(Boolean).slice(0, 8),
    year: Number(paper.year) || null,
    type: arxivId ? 'preprint' : 'paper',
    source: 'semanticscholar',
    abstract: String(paper.abstract || '').trim(),
    license: pdfUrl || arxivId ? 'Open Access' : 'Unknown',
    isOpenAccess: Boolean(pdfUrl || arxivId),
    fullTextUrl,
    pdfUrl: pdfUrl || (arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : ''),
    format,
    landingUrl,
    citations: Number(paper.citationCount) || 0,
  };
}

export function normalizeEuropePmcResult(rec = {}) {
  const doi = normalizeDoi(rec.doi || '');
  const pmcid = rec.pmcid || '';
  const landingUrl = pmcid
    ? `https://europepmc.org/article/PMC/${pmcid.replace(/^PMC/i, '')}`
    : doi
    ? `https://doi.org/${doi}`
    : `https://europepmc.org/search?query=${encodeURIComponent(rec.title || '')}`;

  const isOa = rec.isOpenAccess === 'Y' || Boolean(pmcid);
  const fullTextUrl = pmcid
    ? `https://europepmc.org/article/PMC/${pmcid.replace(/^PMC/i, '')}`
    : '';
  const authors = String(rec.authorString || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);

  return {
    id: doi ? `doi:${doi}` : `epmc:${rec.id || pmcid || rec.title}`,
    doi: doi || null,
    arxivId: null,
    title: String(rec.title || 'Untitled').replace(/\.$/, '').trim(),
    authors,
    year: Number(rec.pubYear) || null,
    type: 'paper',
    source: 'europepmc',
    abstract: String(rec.abstractText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    license: isOa ? 'Open Access' : 'Unknown',
    isOpenAccess: isOa,
    fullTextUrl,
    pdfUrl: '',
    format: fullTextUrl ? 'html' : 'none',
    landingUrl,
    citations: Number(rec.citedByCount) || 0,
  };
}

export function normalizeDoajArticle(art = {}) {
  const bib = art.bibjson || art;
  const doiObj = (bib.identifier || []).find((i) => i?.type?.toLowerCase() === 'doi');
  const doi = normalizeDoi(doiObj?.id || '');
  const fullTextLink = (bib.link || []).find((l) => l?.type === 'fulltext')?.url || '';
  const licenseObj = (bib.license || [])[0];
  const license = licenseObj?.type || 'CC-BY';
  const authors = (bib.author || []).map((a) => a?.name).filter(Boolean).slice(0, 8);
  const landingUrl = fullTextLink || (doi ? `https://doi.org/${doi}` : `https://doaj.org/article/${art.id || ''}`);

  return {
    id: doi ? `doi:${doi}` : `doaj:${art.id || bib.title}`,
    doi: doi || null,
    arxivId: null,
    title: String(bib.title || 'Untitled').trim(),
    authors,
    year: Number(bib.year) || null,
    type: 'paper',
    source: 'doaj',
    abstract: String(bib.abstract || '').trim(),
    license,
    isOpenAccess: true,
    fullTextUrl: fullTextLink,
    pdfUrl: /\.pdf(?:$|\?)/i.test(fullTextLink) ? fullTextLink : '',
    format: fullTextLink ? (/\.pdf(?:$|\?)/i.test(fullTextLink) ? 'pdf' : 'html') : 'none',
    landingUrl,
    citations: 0,
  };
}

export function normalizeCoreWork(work = {}) {
  const doi = normalizeDoi(work.doi || '');
  const fullTextUrl = work.downloadUrl || work.sourceFulltextUrls?.[0] || '';
  const landingUrl = fullTextUrl || (doi ? `https://doi.org/${doi}` : `https://core.ac.uk/works/${work.id || ''}`);
  const isThesis = /thesis|dissertation/i.test(work.documentType || '');

  return {
    id: doi ? `doi:${doi}` : `core:${work.id || work.title}`,
    doi: doi || null,
    arxivId: null,
    title: String(work.title || 'Untitled').trim(),
    authors: (work.authors || []).map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean).slice(0, 8),
    year: Number(work.yearPublished) || null,
    type: isThesis ? 'thesis' : 'paper',
    source: 'core',
    abstract: String(work.abstract || '').trim(),
    license: 'Open Access',
    isOpenAccess: true,
    fullTextUrl,
    pdfUrl: /\.pdf(?:$|\?)/i.test(fullTextUrl) ? fullTextUrl : '',
    format: fullTextUrl ? (/\.pdf(?:$|\?)/i.test(fullTextUrl) ? 'pdf' : 'html') : 'none',
    landingUrl,
    citations: Number(work.citationCount) || 0,
  };
}

export function normalizeOpenLibraryDoc(doc = {}) {
  const key = doc.key || '';
  const landingUrl = key ? `https://openlibrary.org${key}` : 'https://openlibrary.org';
  const iaId = Array.isArray(doc.ia) ? doc.ia[0] : '';
  const fullTextUrl = iaId ? `https://archive.org/details/${iaId}` : landingUrl;

  return {
    id: `openlibrary:${key || doc.title}`,
    doi: null,
    arxivId: null,
    title: String(doc.title || 'Untitled Book').trim(),
    authors: (doc.author_name || []).slice(0, 8),
    year: Number(doc.first_publish_year) || null,
    type: 'book',
    source: 'openlibrary',
    abstract: Array.isArray(doc.first_sentence)
      ? doc.first_sentence[0]
      : typeof doc.first_sentence === 'string'
      ? doc.first_sentence
      : '',
    license: iaId ? 'Open Access / Public Domain' : 'Open Library',
    isOpenAccess: Boolean(iaId || doc.has_fulltext),
    fullTextUrl,
    pdfUrl: '',
    format: 'html',
    landingUrl,
    citations: 0,
  };
}

export function normalizeZenodoRecord(rec = {}) {
  const meta = rec.metadata || {};
  const doi = normalizeDoi(rec.doi || meta.doi || '');
  const resType = String(meta.resource_type?.type || '').toLowerCase();
  const type =
    resType === 'dataset' ? 'dataset' : resType === 'software' ? 'code' : 'paper';
  const landingUrl = rec.links?.self_html || rec.links?.html || `https://zenodo.org/records/${rec.id || ''}`;
  const pdfFile = (rec.files || []).find((f) => /\.pdf$/i.test(f?.key || ''))?.links?.self || '';
  const license = meta.license?.id ? String(meta.license.id).toUpperCase() : 'Open Access';

  return {
    id: doi ? `doi:${doi}` : `zenodo:${rec.id || meta.title}`,
    doi: doi || null,
    arxivId: null,
    title: String(meta.title || 'Untitled Record').trim(),
    authors: (meta.creators || []).map((c) => c?.name).filter(Boolean).slice(0, 8),
    year: meta.publication_date ? Number(String(meta.publication_date).slice(0, 4)) : null,
    type,
    source: 'zenodo',
    abstract: String(meta.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    license,
    isOpenAccess: meta.access_right === 'open' || true,
    fullTextUrl: pdfFile || landingUrl,
    pdfUrl: pdfFile,
    format: pdfFile ? 'pdf' : 'html',
    landingUrl,
    citations: 0,
  };
}

export function normalizeGithubRepo(repo = {}) {
  const fullName = repo.full_name || '';
  const defaultBranch = repo.default_branch || 'main';
  const readmeUrl = fullName
    ? `https://raw.githubusercontent.com/${fullName}/${defaultBranch}/README.md`
    : '';
  return {
    id: `github:${repo.id || fullName}`,
    doi: null,
    arxivId: null,
    title: fullName || repo.name || 'GitHub Repository',
    authors: repo.owner?.login ? [repo.owner.login] : [],
    year: repo.pushed_at ? Number(String(repo.pushed_at).slice(0, 4)) : null,
    type: 'code',
    source: 'github',
    abstract: String(repo.description || '').trim(),
    license: repo.license?.spdx_id || 'Open Source',
    isOpenAccess: true,
    fullTextUrl: readmeUrl || repo.html_url || '',
    pdfUrl: '',
    format: readmeUrl ? 'html' : 'none',
    landingUrl: repo.html_url || '',
    citations: Number(repo.stargazers_count) || 0,
  };
}
