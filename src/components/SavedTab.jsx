import { useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  Highlighter,
  Trash2,
  FolderPlus,
  BookOpenText,
  CheckCircle2,
  CloudDownload,
  Loader2,
} from 'lucide-react';
import { formatPublishedDate } from '../utils/dataFetcher';
import { loadEasySummaryCache } from '../utils/easySummarizer';
import {
  isArticleOfflineReady,
  prefetchSavedCollection,
} from '../utils/offlineReaderCache';
import { TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';

export const BUILTIN_COLLECTIONS = [
  'All Saved',
  'Must Read',
  'Target Jobs',
  'Research Papers',
];

export function buildSavedDigestMarkdown(items = [], collectionName = 'All Saved') {
  const lines = [
    `# Nous Saved Digest — ${collectionName}`,
    '',
    `Exported on ${new Date().toISOString().slice(0, 10)} (${items.length} ${
      items.length === 1 ? 'item' : 'items'
    })`,
    '',
  ];

  for (const item of items) {
    lines.push(`## ${item.title || 'Untitled'}`);
    lines.push(
      `- **Source:** ${item.source || 'Saved'}  \n- **Link:** ${item.url || ''}`
    );
    if (item.collection) {
      lines.push(`- **Collection:** ${item.collection}`);
    }

    const cachedSummary = loadEasySummaryCache({
      id: item.id,
      url: item.url,
      title: item.title,
    });
    if (cachedSummary?.tldr) {
      lines.push('', `**Easy Summary:** ${cachedSummary.tldr}`);
    }

    if (Array.isArray(item.highlights) && item.highlights.length > 0) {
      lines.push('', '**Highlights:**');
      for (const q of item.highlights) {
        lines.push(`> "${q}"`);
      }
    }

    lines.push('', '---', '');
  }

  return lines.join('\n');
}

export default function SavedTab({
  bookmarks = [],
  searchQuery = '',
  onToggleBookmark,
  onUpdateBookmark,
  onOpenArticle,
}) {
  const [activeCollection, setActiveCollection] = useState('All Saved');
  const [customFolders, setCustomFolders] = useState([]);
  const [newFolderInput, setNewFolderInput] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [prefetching, setPrefetching] = useState(false);
  const [prefetchTick, setPrefetchTick] = useState(0);

  const allCollections = useMemo(() => {
    const extra = new Set(customFolders);
    for (const b of bookmarks) {
      if (b.collection && !BUILTIN_COLLECTIONS.includes(b.collection)) {
        extra.add(b.collection);
      }
    }
    return [...BUILTIN_COLLECTIONS, ...Array.from(extra)];
  }, [bookmarks, customFolders]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookmarks.filter((item) => {
      if (activeCollection !== 'All Saved') {
        const itemCol = item.collection || '';
        if (activeCollection === 'Research Papers') {
          const isPaper =
            itemCol === 'Research Papers' ||
            String(item.url || '').includes('arxiv.org') ||
            String(item.source || '').toLowerCase().includes('arxiv') ||
            String(item.source || '').toLowerCase().includes('hugging face');
          if (!isPaper) return false;
        } else if (itemCol !== activeCollection) {
          return false;
        }
      }

      if (!q) return true;
      const hay = `${item.title || ''} ${item.source || ''} ${(item.highlights || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [bookmarks, activeCollection, searchQuery]);

  const handleExportDigest = () => {
    const md = buildSavedDigestMarkdown(filteredBookmarks, activeCollection);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nous-saved-digest.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddFolder = (e) => {
    e.preventDefault();
    const clean = newFolderInput.trim();
    if (!clean) return;
    if (!allCollections.includes(clean)) {
      setCustomFolders((prev) => [...prev, clean]);
    }
    setActiveCollection(clean);
    setNewFolderInput('');
    setShowFolderInput(false);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center border border-[var(--border-subtle)] shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Bookmark className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Saved Library
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Organize bookmarked articles, research papers, jobs, and highlights. Export any collection as a Markdown digest.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={prefetching || filteredBookmarks.length === 0}
            onClick={async () => {
              setPrefetching(true);
              try {
                await prefetchSavedCollection(filteredBookmarks);
                setPrefetchTick((t) => t + 1);
              } finally {
                setPrefetching(false);
              }
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            {prefetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudDownload className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            )}
            {prefetching ? 'Caching...' : 'Prefetch All Saved'}
          </button>

          <button
            type="button"
            onClick={handleExportDigest}
            disabled={filteredBookmarks.length === 0}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-fg)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export Collection .md
          </button>
        </div>
      </section>

      {/* Collection Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {allCollections.map((col) => {
          const active = activeCollection === col;
          return (
            <button
              key={col}
              type="button"
              onClick={() => setActiveCollection(col)}
              className="min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {col}
            </button>
          );
        })}

        {showFolderInput ? (
          <form onSubmit={handleAddFolder} className="inline-flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderInput}
              onChange={(e) => setNewFolderInput(e.target.value)}
              placeholder="Folder name..."
              autoFocus
              className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Add
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowFolderInput(true)}
            className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            New Folder
          </button>
        )}
      </div>

      {filteredBookmarks.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-10 text-center space-y-2">
          <Bookmark className="h-8 w-8 mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            No saved items in &ldquo;{activeCollection}&rdquo;
          </div>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Bookmark any article, research paper, or job — or highlight a quote inside the Markdown Reader to save it here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookmarks.map((item) => (
            <article
              key={item.url}
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] flex-wrap">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.source || 'Saved'}
                    </span>
                    <span>&middot;</span>
                    <span>{formatPublishedDate(item.publishedAt, item.timestamp)}</span>
                    {prefetchTick >= 0 && isArticleOfflineReady(item.url) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3" />
                        Offline Ready
                        <InfoTooltip text={TOOLTIPS.offlineReady} />
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenArticle?.({
                        id: item.id || item.url,
                        title: item.title,
                        url: item.url,
                        publisher: item.source,
                        publishedAt: item.publishedAt,
                        timestamp: item.timestamp,
                      })
                    }
                    className="text-left text-sm font-semibold text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    {item.title}
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <select
                    value={item.collection || ''}
                    aria-label={`Collection for ${item.title}`}
                    onChange={(e) =>
                      onUpdateBookmark?.(item.url, { collection: e.target.value })
                    }
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="">Uncategorized</option>
                    {allCollections
                      .filter((c) => c !== 'All Saved')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>

                  {onOpenArticle && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenArticle({
                          id: item.id || item.url,
                          title: item.title,
                          url: item.url,
                          publisher: item.source,
                          publishedAt: item.publishedAt,
                          timestamp: item.timestamp,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      <BookOpenText className="h-3.5 w-3.5" />
                      Read
                    </button>
                  )}

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${item.title} in new tab`}
                    className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark?.(item)}
                    aria-label={`Remove ${item.title}`}
                    className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {Array.isArray(item.highlights) && item.highlights.length > 0 && (
                <div
                  className="rounded-xl border p-3 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-primary)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    <Highlighter className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
                    Highlights ({item.highlights.length})
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-primary)]">
                    {item.highlights.map((quote, idx) => (
                      <li key={idx} className="leading-relaxed">
                        &ldquo;{quote}&rdquo;
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
