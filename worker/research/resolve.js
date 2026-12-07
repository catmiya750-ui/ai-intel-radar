import { extractArxivId, normalizeDoi } from '../../src/lib/research/normalize.js';

const RESOLVE_TIMEOUT_MS = 6000;

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), RESOLVE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Nous-Research/1.0 (mailto:nous-research@users.noreply.github.com)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

export async function handleResearchResolve(request, corsHeaders = {}) {
  const reqUrl = new URL(request.url);
  const rawDoi = reqUrl.searchParams.get('doi') || '';
  const rawArxiv = reqUrl.searchParams.get('arxiv') || '';
  const rawTitle = reqUrl.searchParams.get('title') || '';

  const arxivId = extractArxivId(rawArxiv || rawDoi || rawTitle);
  if (arxivId) {
    const htmlUrl = `https://arxiv.org/html/${arxivId}`;
    const pdfUrl = `https://arxiv.org/pdf/${arxivId}.pdf`;
    const landingUrl = `https://arxiv.org/abs/${arxivId}`;

    let htmlAvailable = false;
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4000);
      const headRes = await fetch(htmlUrl, { method: 'HEAD', signal: controller.signal });
      clearTimeout(t);
      htmlAvailable = headRes.ok;
    } catch {
      htmlAvailable = false;
    }

    return new Response(
      JSON.stringify({
        url: htmlAvailable ? htmlUrl : pdfUrl,
        format: htmlAvailable ? 'html' : 'pdf',
        license: 'arXiv',
        landingUrl,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }

  const doi = normalizeDoi(rawDoi);
  if (rawDoi.trim() && (!doi || !/^10\.\d{4,9}\/\S+$/i.test(doi))) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Invalid DOI format',
        hint: 'Provide a valid DOI (e.g., 10.1000/xyz) or arXiv ID.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
  if (!doi) {
    return new Response(
      JSON.stringify({ url: '', format: 'none', license: 'Unknown', landingUrl: '' }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }

  const [oaWork, unpaywall] = await Promise.all([
    fetchJsonWithTimeout(
      `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(
        doi
      )}?mailto=nous-research@users.noreply.github.com`
    ),
    fetchJsonWithTimeout(
      `https://api.unpaywall.org/v2/${encodeURIComponent(
        doi
      )}?email=nous-research@users.noreply.github.com`
    ),
  ]);

  const bestUpw = unpaywall?.best_oa_location;
  const bestOa = oaWork?.best_oa_location;

  const candidateUrl =
    bestUpw?.url_for_landing_page && !bestUpw?.url_for_pdf
      ? bestUpw.url_for_landing_page
      : bestUpw?.url_for_pdf ||
        bestOa?.pdf_url ||
        bestOa?.landing_page_url ||
        oaWork?.open_access?.oa_url ||
        '';

  const isOa = Boolean(unpaywall?.is_oa || oaWork?.open_access?.is_oa);
  const license = bestUpw?.license || bestOa?.license || (isOa ? 'Open Access' : 'Unknown');
  const landingUrl =
    bestUpw?.url_for_landing_page ||
    bestOa?.landing_page_url ||
    `https://doi.org/${doi}`;

  if (!isOa || !candidateUrl) {
    return new Response(
      JSON.stringify({
        url: '',
        format: 'none',
        license: 'Unknown',
        landingUrl,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }

  const format = /\.pdf(?:$|\?)/i.test(candidateUrl) ? 'pdf' : 'html';
  return new Response(
    JSON.stringify({
      url: candidateUrl,
      format,
      license: String(license).toUpperCase().startsWith('CC')
        ? String(license).toUpperCase()
        : license,
      landingUrl,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
  );
}
