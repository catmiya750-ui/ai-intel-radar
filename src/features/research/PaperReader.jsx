import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  BookOpen,
  Copy,
  Check,
  Download,
  ExternalLink,
  Highlighter,
  Loader2,
  PanelRight,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteHighlight,
  getHighlightsForPaper,
  saveHighlight,
  saveResearchPaper,
  updateHighlightNote,
  updatePaperProgress,
} from '../../services/articlesDB';
import {
  downloadPaperNotes,
  explainPaperHelper,
  exportPaperNotesMarkdown,
} from '../../lib/research/notesExporter';

const SWATCHES = [
  { id: 'cyan', label: 'Cyan', css: 'var(--accent)' },
  { id: 'green', label: 'Green', css: 'var(--good)' },
  { id: 'amber', label: 'Amber', css: 'var(--warn)' },
];

export default function PaperReader({
  paper,
  markdown = '',
  onClose,
  settings = {},
  onPaperUpdated,
}) {
  const [highlights, setHighlights] = useState([]);
  const [notesOpen, setNotesOpen] = useState(true);
  const [selectedText, setSelectedText] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [copiedNotes, setCopiedNotes] = useState(false);

  const [helperResult, setHelperResult] = useState(null);
  const [helperLoading, setHelperLoading] = useState(false);
  const [progress, setProgress] = useState(paper?.progress || 0);

  const scrollRef = useRef(null);
  const progressTimerRef = useRef(null);

  useEffect(() => {
    if (!paper?.id) return;
    let cancelled = false;
    saveResearchPaper({
      ...paper,
      lastOpenedAt: new Date().toISOString(),
    })
      .then(() => onPaperUpdated?.())
      .catch(() => {});

    getHighlightsForPaper(paper.id)
      .then((list) => {
        if (!cancelled) {
          setHighlights(
            [...list].sort((a, b) => Date.parse(a.createdAt || 0) - Date.parse(b.createdAt || 0))
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    };
  }, [paper?.id]);

  useEffect(() => {
    if (!paper) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paper, onClose]);

  const activeText = useMemo(
    () => markdown || paper?.markdown || paper?.abstract || '',
    [markdown, paper]
  );

  if (!paper) return null;

  const isPdfOnly = paper.format === 'pdf' && !markdown && !paper.markdown && paper.pdfUrl;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || !paper?.id) return;
    const scrollable = el.scrollHeight - el.clientHeight;
    if (scrollable <= 0) return;
    const pct = Math.min(100, Math.max(0, Math.round((el.scrollTop / scrollable) * 100)));
    setProgress(pct);

    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    progressTimerRef.current = setTimeout(() => {
      updatePaperProgress(paper.id, pct)
        .then(() => onPaperUpdated?.())
        .catch(() => {});
    }, 1500);
  };

  const handleSelection = () => {
    const sel = window.getSelection?.()?.toString().trim() || '';
    if (sel.length >= 8) {
      setSelectedText(sel.slice(0, 500));
    } else if (!addingNote) {
      setSelectedText('');
    }
  };

  const handleCreateHighlight = async (color = 'cyan', withNote = '') => {
    if (!selectedText || !paper?.id) return;
    await saveResearchPaper(paper);
    const created = await saveHighlight({
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      paperId: paper.id,
      text: selectedText,
      anchor: {
        sectionTitle: '',
        snippetPrefix: selectedText.slice(0, 48),
      },
      color,
      note: withNote.trim(),
      createdAt: new Date().toISOString(),
    });
    if (created) {
      setHighlights((prev) => [...prev, created]);
      onPaperUpdated?.();
    }
    window.getSelection?.()?.removeAllRanges();
    setSelectedText('');
    setNoteDraft('');
    setAddingNote(false);
    setNotesOpen(true);
  };

  const handleRunHelper = async (mode, textOverride = '') => {
    setHelperLoading(true);
    try {
      const res = await explainPaperHelper({
        mode,
        selectedText: textOverride,
        paper,
        fullText: activeText,
        settings,
      });
      setHelperResult(res);
    } finally {
      setHelperLoading(false);
    }
  };

  const handleCopyNotes = async () => {
    const md = exportPaperNotesMarkdown(paper, highlights);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedNotes(true);
      setTimeout(() => setCopiedNotes(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const scrollToHighlight = (snippet) => {
    const container = scrollRef.current;
    if (!container || !snippet) return;
    const target = Array.from(container.querySelectorAll('p, li, blockquote, h2, h3')).find((el) =>
      (el.textContent || '').includes(snippet.slice(0, 32))
    );
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Top Study Bar */}
      <header className="h-14 border-b border-[var(--line)] bg-[var(--surface)] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-semibold truncate">{paper.title}</h1>
            <div className="text-[11px] text-[var(--muted)] flex items-center gap-2 tabular-nums">
              <span>{paper.license || 'Open Access'}</span>
              <span>&middot;</span>
              <span>{progress}% read</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <PanelRight className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            Notes ({highlights.length})
          </button>
          {(paper.landingUrl || paper.url) && (
            <a
              href={paper.landingUrl || paper.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              Original <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          onMouseUp={handleSelection}
          onTouchEnd={handleSelection}
          className="flex-1 overflow-y-auto px-4 sm:px-8 py-6"
        >
          <div className="max-w-[720px] mx-auto space-y-6">
            {/* Plain-English Helper Bar */}
            <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  Plain-English Helper
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'summarize', label: 'Summarize this paper' },
                    { id: 'terms', label: 'Explain key terms' },
                    { id: 'prereqs', label: 'What should I know first?' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={helperLoading}
                      onClick={() => handleRunHelper(btn.id)}
                      className="rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent)] px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {helperLoading && (
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Preparing plain-English explanation...
                </div>
              )}

              {helperResult?.text && !helperLoading && (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-surface-elevated)] p-3 text-xs leading-relaxed whitespace-pre-wrap">
                  {helperResult.text}
                </div>
              )}
            </section>

            {isPdfOnly ? (
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--line)] flex items-center justify-between text-xs">
                  <span className="text-[var(--muted)]">Open-Access PDF Edition</span>
                  <a
                    href={paper.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Open PDF in New Tab &rarr;
                  </a>
                </div>
                <iframe src={paper.pdfUrl} title={paper.title} className="w-full h-[70vh] bg-white" />
              </div>
            ) : (
              <article className="prose prose-sm max-w-none leading-relaxed text-[var(--text)]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeText}</ReactMarkdown>
              </article>
            )}
          </div>
        </div>

        {/* Collapsible Study Notes Panel */}
        {notesOpen && (
          <aside className="w-full sm:w-80 lg:w-96 border-t sm:border-t-0 sm:border-l border-[var(--line)] bg-[var(--surface)] flex flex-col max-h-[45vh] sm:max-h-none absolute sm:static bottom-0 inset-x-0 z-20">
            <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <BookOpen className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                Study Notes ({highlights.length})
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyNotes}
                  disabled={highlights.length === 0}
                  className="rounded-lg border border-[var(--line)] px-2 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {copiedNotes ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedNotes ? 'Copied' : 'Copy Notes'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadPaperNotes(paper, highlights)}
                  disabled={highlights.length === 0}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  <Download className="h-3 w-3" />
                  Export .md
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {highlights.length === 0 ? (
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  Select any passage in the paper to highlight it in Cyan, Green, or Amber and attach study notes.
                </p>
              ) : (
                highlights.map((hl) => {
                  const swatch = SWATCHES.find((s) => s.id === hl.color)?.css || 'var(--accent)';
                  return (
                    <div
                      key={hl.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg-surface-elevated)] p-3 space-y-2 text-xs"
                      style={{ borderLeftWidth: 3, borderLeftColor: swatch }}
                    >
                      <button
                        type="button"
                        onClick={() => scrollToHighlight(hl.anchor?.snippetPrefix || hl.text)}
                        className="text-left text-[var(--text)] leading-snug hover:underline cursor-pointer"
                      >
                        &ldquo;{hl.text}&rdquo;
                      </button>

                      {editingId === hl.id ? (
                        <div className="space-y-1.5">
                          <textarea
                            rows={2}
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-[11px] text-[var(--muted)] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const updated = await updateHighlightNote(hl.id, editingNoteText);
                                if (updated) {
                                  setHighlights((prev) =>
                                    prev.map((x) => (x.id === hl.id ? updated : x))
                                  );
                                }
                                setEditingId(null);
                              }}
                              className="text-[11px] font-semibold cursor-pointer"
                              style={{ color: 'var(--accent)' }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {hl.note || 'No note yet.'}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(hl.id);
                                setEditingNoteText(hl.note || '');
                              }}
                              className="text-[11px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteHighlight(hl.id);
                                setHighlights((prev) => prev.filter((x) => x.id !== hl.id));
                                onPaperUpdated?.();
                              }}
                              aria-label="Delete highlight"
                              className="text-[var(--muted)] hover:text-rose-400 cursor-pointer p-0.5"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Floating Selection Highlight Toolbar */}
      {selectedText && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 shadow-2xl space-y-2 max-w-md w-[92%]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Highlighter className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              {SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={`Highlight ${sw.label}`}
                  onClick={() => handleCreateHighlight(sw.id)}
                  className="h-6 w-6 rounded-full border border-white/20 cursor-pointer"
                  style={{ backgroundColor: sw.css }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAddingNote((v) => !v)}
                className="rounded-lg border border-[var(--line)] px-2.5 py-1 font-medium cursor-pointer"
              >
                Add note
              </button>
              <button
                type="button"
                onClick={() => {
                  const quote = selectedText;
                  setSelectedText('');
                  handleRunHelper('selection', quote);
                }}
                className="rounded-lg px-2.5 py-1 font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Explain
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedText('');
                  setAddingNote(false);
                }}
                aria-label="Dismiss selection toolbar"
                className="p-1 text-[var(--muted)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {addingNote && (
            <div className="flex gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a study note for this highlight..."
                autoFocus
                className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => handleCreateHighlight('cyan', noteDraft)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Save
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
