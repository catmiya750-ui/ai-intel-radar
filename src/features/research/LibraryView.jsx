import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  FolderOpen,
  Plus,
  StickyNote,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteResearchPaper,
  getAllHighlights,
  getAllResearchPapers,
  updatePaperTags,
} from '../../services/articlesDB.js';
import EmptyState from '../../components/ui/EmptyState.jsx';
import PaperReader from './PaperReader.jsx';

const DEFAULT_SUGGESTED_TAGS = ['RAG', 'Systems', 'Foundations'];

export default function LibraryView({ settings = {}, onSwitchToSearch }) {
  const [papers, setPapers] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTag, setSelectedTag] = useState('all');
  const [hasNotesOnly, setHasNotesOnly] = useState(false);
  const [activePaper, setActivePaper] = useState(null);
  const [editingTagPaperId, setEditingTagPaperId] = useState(null);
  const [newTagInput, setNewTagInput] = useState('');

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [allPapers, allHighlights] = await Promise.all([
        getAllResearchPapers(),
        getAllHighlights(),
      ]);
      const sorted = [...(allPapers || [])].sort(
        (a, b) => (b.lastOpenedAt || b.savedAt || 0) - (a.lastOpenedAt || a.savedAt || 0)
      );
      setPapers(sorted);
      setHighlights(allHighlights || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const highlightCountByPaper = useMemo(() => {
    const counts = new Map();
    for (const h of highlights) {
      if (!h?.paperId) continue;
      counts.set(h.paperId, (counts.get(h.paperId) || 0) + 1);
    }
    return counts;
  }, [highlights]);

  const allTags = useMemo(() => {
    const tagSet = new Set(DEFAULT_SUGGESTED_TAGS);
    for (const p of papers) {
      for (const t of p.tags || []) {
        if (t) tagSet.add(t);
      }
    }
    return Array.from(tagSet);
  }, [papers]);

  const continueReading = useMemo(
    () =>
      papers
        .filter((p) => {
          const prog = Number(p.progress || 0);
          return prog > 0 && prog < 95;
        })
        .slice(0, 3),
    [papers]
  );

  const filteredPapers = useMemo(() => {
    return papers.filter((p) => {
      if (selectedTag !== 'all' && !(p.tags || []).includes(selectedTag)) {
        return false;
      }
      if (hasNotesOnly && (highlightCountByPaper.get(p.id) || 0) === 0) {
        return false;
      }
      return true;
    });
  }, [papers, selectedTag, hasNotesOnly, highlightCountByPaper]);

  const handleDeletePaper = async (paperId) => {
    await deleteResearchPaper(paperId);
    setPapers((prev) => prev.filter((p) => p.id !== paperId));
    setHighlights((prev) => prev.filter((h) => h.paperId !== paperId));
  };

  const handleAddTag = async (paper, tagRaw) => {
    const tag = String(tagRaw || '').trim();
    if (!tag) return;
    const nextTags = Array.from(new Set([...(paper.tags || []), tag]));
    await updatePaperTags(paper.id, nextTags);
    setPapers((prev) =>
      prev.map((p) => (p.id === paper.id ? { ...p, tags: nextTags } : p))
    );
    setNewTagInput('');
    setEditingTagPaperId(null);
  };

  const handleRemoveTag = async (paper, tag) => {
    const nextTags = (paper.tags || []).filter((t) => t !== tag);
    await updatePaperTags(paper.id, nextTags);
    setPapers((prev) =>
      prev.map((p) => (p.id === paper.id ? { ...p, tags: nextTags } : p))
    );
  };

  if (loading) {
    return (
      <div className="space-y-3 py-6">
        <div className="h-24 animate-pulse rounded-xl border border-[var(--line)] bg-[var(--surface)]" />
        <div className="h-24 animate-pulse rounded-xl border border-[var(--line)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (papers.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Your Saved Library is empty"
        description="Save any open-access paper, book, thesis, or repository from the Research Library search to track reading progress, highlight passages, and export study notes."
        action={
          onSwitchToSearch
            ? { label: 'Search Open-Access Library', onClick: onSwitchToSearch }
            : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Continue reading strip */}
      {continueReading.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Continue reading
            </h3>
            <span className="text-xs text-[var(--muted)]">
              {continueReading.length} in progress
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {continueReading.map((paper) => {
              const progress = Math.min(100, Math.max(0, Math.round(paper.progress || 0)));
              const noteCount = highlightCountByPaper.get(paper.id) || 0;
              return (
                <div
                  key={`continue-${paper.id}`}
                  className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                      <span className="truncate">{paper.source || 'Open Access'}</span>
                      {noteCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text)]">
                          <StickyNote className="h-3 w-3 text-[var(--accent)]" />
                          {noteCount} notes
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 line-clamp-2 text-sm font-semibold text-[var(--text)]">
                      {paper.title}
                    </h4>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--muted)]">
                        <span>Progress</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-elevated)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePaper(paper)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTag('all')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTag === 'all'
                ? 'bg-[var(--accent)] text-white'
                : 'border border-[var(--line)] bg-[var(--bg-surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            All ({papers.length})
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag === selectedTag ? 'all' : tag)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedTag === tag
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--line)] bg-[var(--bg-surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Tag className="h-3 w-3" />
              {tag}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setHasNotesOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-medium transition ${
            hasNotesOnly
              ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
              : 'border-[var(--line)] bg-[var(--bg-surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]'
          }`}
        >
          <StickyNote className="h-3.5 w-3.5" />
          Has notes
        </button>
      </div>

      {/* Saved works list */}
      {filteredPapers.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No saved works match this filter"
          description="Try clearing the tag or Has notes filter to see all saved items."
          action={{
            label: 'Clear filters',
            onClick: () => {
              setSelectedTag('all');
              setHasNotesOnly(false);
            },
          }}
        />
      ) : (
        <div className="space-y-3">
          {filteredPapers.map((paper) => {
            const noteCount = highlightCountByPaper.get(paper.id) || 0;
            const progress = Math.min(100, Math.max(0, Math.round(paper.progress || 0)));
            const isEditingTag = editingTagPaperId === paper.id;

            return (
              <article
                key={paper.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)]/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                      {paper.type && (
                        <span className="rounded bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 uppercase tracking-wide text-[10px] font-semibold text-[var(--text)]">
                          {paper.type}
                        </span>
                      )}
                      {paper.source && <span>{paper.source}</span>}
                      {paper.year && <span>{paper.year}</span>}
                      {paper.license && (
                        <span className="rounded border border-[var(--good)]/30 bg-[var(--good)]/10 px-1.5 py-0.5 text-[10px] text-[var(--good)]">
                          {paper.license}
                        </span>
                      )}
                      {noteCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                          <StickyNote className="h-3 w-3" />
                          {noteCount} notes
                        </span>
                      )}
                      {progress > 0 && (
                        <span className="text-[10px] text-[var(--muted)]">
                          {progress}% read
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--text)]">
                      {paper.title}
                    </h3>

                    {Array.isArray(paper.authors) && paper.authors.length > 0 && (
                      <p className="mt-1 truncate text-xs text-[var(--muted)]">
                        {paper.authors.slice(0, 4).join(', ')}
                        {paper.authors.length > 4 ? ' et al.' : ''}
                      </p>
                    )}

                    {/* Tags row */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {(paper.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 text-[11px] text-[var(--text)]"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(paper, tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="text-[var(--muted)] hover:text-[var(--text)]"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}

                      {isEditingTag ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleAddTag(paper, newTagInput);
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={newTagInput}
                            onChange={(e) => setNewTagInput(e.target.value)}
                            placeholder="Tag name"
                            autoFocus
                            className="w-24 rounded-md border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="submit"
                            className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[11px] font-medium text-white"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTagPaperId(null);
                              setNewTagInput('');
                            }}
                            className="text-[11px] text-[var(--muted)]"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTagPaperId(paper.id);
                            setNewTagInput('');
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--line)] px-2 py-0.5 text-[11px] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                        >
                          <Plus className="h-3 w-3" />
                          Tag
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePaper(paper)}
                      className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open
                    </button>
                    {paper.landingUrl && (
                      <a
                        href={paper.landingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open original landing page"
                        className="inline-flex items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] p-1.5 text-[var(--muted)] hover:text-[var(--text)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeletePaper(paper.id)}
                      aria-label="Remove from Saved Library"
                      className="inline-flex items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] p-1.5 text-[var(--muted)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activePaper && (
        <PaperReader
          paper={activePaper}
          markdown={activePaper.markdown || ''}
          settings={settings}
          onClose={() => {
            setActivePaper(null);
            loadLibrary();
          }}
          onPaperUpdated={loadLibrary}
        />
      )}
    </div>
  );
}
