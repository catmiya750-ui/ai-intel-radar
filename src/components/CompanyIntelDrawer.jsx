import { useMemo } from 'react';
import {
  X,
  Building2,
  Eye,
  Check,
  Newspaper,
  Briefcase,
  ExternalLink,
  BookOpenText,
} from 'lucide-react';
import { getCompanyMeta } from '../utils/companyMatcher';
import { formatPublishedDate } from '../utils/dataFetcher';
import { flattenCachedJobs, loadJobsCacheV2 } from '../utils/jobsFetcher';

export default function CompanyIntelDrawer({
  companyName,
  onClose,
  discoveryArticles = [],
  aiLabItems = [],
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  onOpenArticle,
}) {
  const meta = useMemo(() => getCompanyMeta(companyName), [companyName]);
  const isWatched = useMemo(
    () =>
      Boolean(
        companyName &&
          watchlist.some((t) => t.toLowerCase() === companyName.toLowerCase())
      ),
    [companyName, watchlist]
  );

  const matchingNews = useMemo(() => {
    if (!companyName) return [];
    const terms = (meta?.keywords || [companyName]).map((k) => k.toLowerCase());
    const combined = [...discoveryArticles, ...aiLabItems];
    const seen = new Set();

    return combined
      .filter((item) => {
        const url = item.url || item.id;
        if (!url || seen.has(url)) return false;
        const hay = `${item.title || ''} ${item.publisher || ''} ${
          item.source || ''
        } ${item.description || ''}`.toLowerCase();
        const hit = terms.some((t) => hay.includes(t));
        if (hit) seen.add(url);
        return hit;
      })
      .sort(
        (a, b) =>
          Date.parse(b.publishedAt || b.collectedAt || 0) -
          Date.parse(a.publishedAt || a.collectedAt || 0)
      )
      .slice(0, 12);
  }, [companyName, meta, discoveryArticles, aiLabItems]);

  const liveRoles = useMemo(() => {
    if (!companyName) return [];
    const target = companyName.toLowerCase();
    const allJobs = flattenCachedJobs(loadJobsCacheV2());
    return allJobs
      .filter((j) => {
        const cname = (j.companyName || '').toLowerCase();
        return cname === target || cname.includes(target) || target.includes(cname);
      })
      .slice(0, 15);
  }, [companyName]);

  if (!companyName) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />
      <aside
        role="dialog"
        aria-label={`${companyName} Intel`}
        className="relative z-10 w-full max-w-xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 sm:p-6 overflow-y-auto drawer-scroll-contain space-y-5 animate-drawer-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Building2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]">
                {meta?.tag || 'Company'}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {meta?.name || companyName}
            </h2>
            {meta?.focus && (
              <p className="text-xs text-[var(--text-secondary)]">{meta.focus}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close company intel drawer"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              isWatched
                ? onRemoveWatchlistTag?.(
                    watchlist.find((t) => t.toLowerCase() === companyName.toLowerCase()) ||
                      companyName
                  )
                : onAddWatchlistTag?.(meta?.name || companyName)
            }
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            style={
              isWatched
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary)',
                  }
                : {
                    backgroundColor: 'var(--accent-primary)',
                    borderColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }
            }
          >
            {isWatched ? <Check className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {isWatched ? 'Watching' : '+ Watch Company'}
          </button>

          {meta?.website && (
            <a
              href={meta.website}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Website <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Recent News & Releases */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Newspaper className="h-3.5 w-3.5" />
            Recent News &amp; Releases ({matchingNews.length})
          </div>
          {matchingNews.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5">
              No recent local articles mention {companyName} yet.
            </p>
          ) : (
            <div className="space-y-2">
              {matchingNews.map((art) => (
                <button
                  key={art.url || art.id}
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenArticle?.(art);
                  }}
                  className="w-full text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-primary)] p-3 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2">
                    {art.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {art.publisher || art.source || 'Source'} &middot;{' '}
                    {formatPublishedDate(art.publishedAt, art.timestamp)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Live Open Roles */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Briefcase className="h-3.5 w-3.5" />
            Live Open Roles ({liveRoles.length})
          </div>
          {liveRoles.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5">
              No cached ATS openings found for {companyName} right now.
            </p>
          ) : (
            <div className="space-y-2">
              {liveRoles.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {job.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {job.city || job.location} &middot; {job.workMode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        const richBody = (job.fullDescription || job.description || '').trim();
                        onOpenArticle?.({
                          id: job.id,
                          title: `${job.companyName} — ${job.title}`,
                          url: job.applyUrl,
                          publisher: job.companyName,
                          source: job.companyName,
                          sourceType: 'Primary Source',
                          publishedAt: job.updatedAt,
                          description: job.descriptionSnippet || richBody.slice(0, 220),
                          markdown: richBody
                            ? `# ${job.title}\n\n**Company:** ${job.companyName}  \n**Location:** ${job.location} (${job.workMode})  \n**Experience:** ${job.experienceRequired}\n\n---\n\n${richBody}`
                            : undefined,
                          isJobDescription: true,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      <BookOpenText className="h-3 w-3" />
                      Read JD
                    </button>
                    <a
                      href={job.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-primary-fg)',
                      }}
                    >
                      Apply Official &rarr;
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
