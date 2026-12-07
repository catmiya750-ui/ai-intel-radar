import { extractArticleFromHtml } from '../articleExtractor.js';

export const OA_FULLTEXT_ALLOWED_HOSTS = [
  'arxiv.org',
  'export.arxiv.org',
  'ar5iv.labs.arxiv.org',
  'europepmc.org',
  'ncbi.nlm.nih.gov',
  'doaj.org',
  'core.ac.uk',
  'zenodo.org',
  'openlibrary.org',
  'archive.org',
  'api.github.com',
  'github.com',
  'raw.githubusercontent.com',
];

const MAX_FULLTEXT_BYTES = 2 * 1024 * 1024; // 2MB
const FULLTEXT_TIMEOUT_MS = 8000;

export function isAllowedOaFulltextUrl(rawUrl, isPrivateHostFn) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (typeof isPrivateHostFn === 'function' && isPrivateHostFn(host)) {
      return false;
    }
    return OA_FULLTEXT_ALLOWED_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

export async function handleResearchFulltext(
  request,
  { corsHeaders = {}, isPrivateHostFn } = {}
) {
  const reqUrl = new URL(request.url);
  const targetUrl = (reqUrl.searchParams.get('url') || '').trim();
  const license = (reqUrl.searchParams.get('license') || 'Open Access').trim();

  if (!targetUrl || !isAllowedOaFulltextUrl(targetUrl, isPrivateHostFn)) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Forbidden: URL is not on the open-access fulltext allowlist.',
        hint: 'Only legal open-access repositories on the allowlist can be fetched.',
      }),
      { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FULLTEXT_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Nous-Research/1.0 (+https://github.com)',
        Accept: 'text/html,application/xhtml+xml,text/plain,text/markdown;q=0.9,*/*;q=0.8',
      },
    });

    if (!upstreamRes.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: `Upstream open-access host returned HTTP ${upstreamRes.status}`,
        }),
        { status: 502, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const contentLength = Number(upstreamRes.headers.get('content-length') || 0);
    if (contentLength > MAX_FULLTEXT_BYTES) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Response exceeds 2MB open-access limit.' }),
        { status: 413, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const rawText = await upstreamRes.text();
    const byteLen = new TextEncoder().encode(rawText).byteLength;
    if (byteLen > MAX_FULLTEXT_BYTES) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Response exceeds 2MB open-access limit.' }),
        { status: 413, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const finalUrl = upstreamRes.url || targetUrl;
    const isRawMd =
      finalUrl.includes('raw.githubusercontent.com') ||
      (upstreamRes.headers.get('content-type') || '').includes('text/markdown');

    if (isRawMd) {
      return new Response(
        JSON.stringify({
          ok: true,
          markdown: rawText,
          title: finalUrl.split('/').pop() || 'Open-Access Document',
          license,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const extracted = extractArticleFromHtml(rawText, finalUrl);
    if (!extracted?.ok || !extracted.article?.markdown) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: extracted?.reason || 'Could not extract readable HTML text.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        markdown: extracted.article.markdown,
        title: extracted.article.title || 'Open-Access Paper',
        license,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return new Response(
      JSON.stringify({
        ok: false,
        error: isTimeout
          ? 'Open-access fulltext fetch timed out after 8s'
          : err?.message || 'Open-access fulltext fetch failed',
      }),
      {
        status: isTimeout ? 504 : 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
