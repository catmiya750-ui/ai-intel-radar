import { X, Clock, BookOpenText, ExternalLink } from 'lucide-react';
import { COPY } from '../constants/copy';
import { formatPublishedDate } from '../utils/dataFetcher';

function sourceLabel(sourceType) {
  if (sourceType === 'Primary Source') return COPY.sourceTypeOfficial;
  if (sourceType === 'Research Preprint') return 'Research Preprint';
  if (sourceType === 'Independent Reporting') return 'Independent Reporting';
  if (sourceType === 'Community Opinion') return 'Community Discussion';
  return sourceType || 'Source';
}

function sourceBadgeStyle(sourceType) {
  if (sourceType === 'Primary Source') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (sourceType === 'Research Preprint') {
    return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
  }
  if (sourceType === 'Independent Reporting') {
    return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export default function StoryTimelineDrawer({
  isOpen,
  onClose,
  leadArticle,
  clusterArticles = [],
  onOpenArticle,
}) {
  if (!isOpen || !leadArticle) return null;

  const sorted = [...clusterArticles].sort(
    (a, b) =>
      Date.parse(a.publishedAt || a.collectedAt || 0) -
      Date.parse(b.publishedAt || b.collectedAt || 0)
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />
      <aside
        role="dialog"
        aria-label="Story Evolution Timeline"
        className="relative z-10 w-full max-w-xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 sm:p-6 overflow-y-auto drawer-scroll-contain space-y-5 animate-drawer-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              <Clock className="h-3.5 w-3.5" />
              Story Evolution Timeline ({sorted.length} sources)
            </div>
            <h2 className="text-base font-bold text-[var(--text-primary)] mt-1 leading-snug">
              {leadArticle.title}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Ordered chronologically from earliest announcement to latest coverage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story timeline"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative pl-5 border-l border-[var(--border-subtle)] space-y-4">
          {sorted.map((item, idx) => (
            <div
              key={item.id || item.url || idx}
              className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-2.5"
            >
              <span
                className="absolute -left-[25px] top-5 h-3 w-3 rounded-full border-2 border-[var(--bg-surface)]"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span
                  className={`px-2 py-0.5 rounded-full border font-medium ${sourceBadgeStyle(
                    item.sourceType
                  )}`}
                >
                  {sourceLabel(item.sourceType)}
                </span>
                <span className="text-[var(--text-muted)] tabular-nums">
                  {formatPublishedDate(item.publishedAt, item.timestamp)}
                </span>
              </div>

              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {item.publisher || item.discoverySource || 'Source'}
              </div>

              <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                {item.title}
              </h3>

              {item.description && (
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenArticle?.(item);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  <BookOpenText className="h-3.5 w-3.5" />
                  Read in Nous
                </button>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Original
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
