function normalizedTitleKey(title = '') {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FORMAT_PRIORITY = { html: 3, pdf: 2, none: 1 };

export function dedupeResearchItems(items = []) {
  const byKey = new Map();

  for (const item of items) {
    if (!item?.title) continue;
    const key = item.doi
      ? `doi:${item.doi}`
      : item.arxivId
      ? `arxiv:${item.arxivId}`
      : `title:${normalizedTitleKey(item.title)}`;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...item, sources: [item.source] });
      continue;
    }

    const existingFmtScore = FORMAT_PRIORITY[existing.format || 'none'] || 1;
    const incomingFmtScore = FORMAT_PRIORITY[item.format || 'none'] || 1;
    const preferIncomingUrl = incomingFmtScore > existingFmtScore && item.fullTextUrl;

    byKey.set(key, {
      ...existing,
      doi: existing.doi || item.doi,
      arxivId: existing.arxivId || item.arxivId,
      authors: existing.authors?.length >= (item.authors?.length || 0) ? existing.authors : item.authors,
      year: existing.year || item.year,
      abstract:
        (item.abstract || '').length > (existing.abstract || '').length
          ? item.abstract
          : existing.abstract,
      license:
        existing.license && existing.license !== 'Unknown'
          ? existing.license
          : item.license || existing.license,
      isOpenAccess: existing.isOpenAccess || item.isOpenAccess,
      fullTextUrl: preferIncomingUrl ? item.fullTextUrl : existing.fullTextUrl || item.fullTextUrl,
      pdfUrl: existing.pdfUrl || item.pdfUrl || '',
      format: preferIncomingUrl ? item.format : existing.format !== 'none' ? existing.format : item.format,
      landingUrl: existing.landingUrl || item.landingUrl,
      citations: Math.max(existing.citations || 0, item.citations || 0),
      sources: Array.from(new Set([...(existing.sources || [existing.source]), item.source])),
    });
  }

  return Array.from(byKey.values());
}
