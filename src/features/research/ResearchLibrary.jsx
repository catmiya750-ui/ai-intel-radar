import { useState } from 'react';
import {
  Search,
  BookOpen,
  ExternalLink,
  Bookmark,
  FileText,
  AlertTriangle,
  Code2,
  Loader2,
  X,
} from 'lucide-react';
import {
  fetchOpenAccessFulltext,
  resolveOpenAccessCopy,
  searchOpenAccessResearch,
} from '../../lib/research/client';
import { CardSkeleton } from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import Tooltip from '../../components/ui/Tooltip';
import { findGithubRepoUrls } from '../../utils/paperHelpers';
import { getItemWatchlistHits } from '../../utils/watchlist';
import { extractMentionedCompanies } from '../../utils/companyMatcher';
import { saveResearchPaper } from '../../services/articlesDB';
import PaperReader from './PaperReader';

const QUICK_TOPICS = [
  'RAG evaluation',
  'LLM Agents',
  'Speculative Decoding',
  'Mixture of Experts',
];

export default function ResearchLibrary({
  bookmarkedUrls = new Set(),
  onToggleBookmark,
  onOpenArticle,
  watchlist = [],
  onSelectCompany,
  settings = {},
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('');
  const [oaOnly, setOaOnly] = useState(true);

  const [results, setResults] = useState([]);
  const [sourcesFailed, setSourcesFailed] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [openingId, setOpeningId] = useState(null);
  const [pdfModal, setPdfModal] = useState(null);
  const [readerState, setReaderState] = useState(null);
  const [visibleCount, setVisibleCount] = useState(30);

  const runSearch = async (overrideQuery) => {
    const q = (overrideQuery !== undefined ? overrideQuery : query).trim();
    if (q.length < 2) {
      setErrorMsg('Please enter at least 2 characters to search.');
      return;
    }
    setQuery(q);
    setErrorMsg('');
    setLoading(true);
    setHasSearched(true);
    setVisibleCount(30);
    try {
      const data = await searchOpenAccessResearch({
        q,
        type: typeFilter,
        year: yearFilter,
        oa: oaOnly,
        source: sourceFilter,
        page: 1,
      });
      setResults(data.results || []);
      setSourcesFailed(data.sourcesFailed || []);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to search open-access repositories.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPaper = async (item) => {
    setOpeningId(item.id);
    try {
      let targetUrl = item.fullTextUrl;
      let format = item.format;
      let license = item.license;
      let landingUrl = item.landingUrl;

      if (!targetUrl || format === 'none') {
        const resolved = await resolveOpenAccessCopy({
          doi: item.doi || '',
          arxiv: item.arxivId || '',
          title: item.title,
        });
        targetUrl = resolved.url;
        format = resolved.format;
        license = resolved.license || license;
        landingUrl = resolved.landingUrl || landingUrl;
      }

      if (format === 'html' && targetUrl) {
        try {
          const full = await fetchOpenAccessFulltext({ url: targetUrl, license });
          if (full?.ok && full.markdown) {
            const savedPaper = await saveResearchPaper({
              ...item,
              license: license || item.license,
              landingUrl: landingUrl || item.landingUrl,
              markdown: full.markdown,
              lastOpenedAt: Date.now(),
            });
            setReaderState({ paper: savedPaper, markdown: full.markdown });
            return;
          }
        } catch {
          // Fallback to PDF or abstract below if HTML host is not in allowlist
        }
      }

      if ((format === 'pdf' && targetUrl) || item.pdfUrl) {
        const pdfUrl = format === 'pdf' && targetUrl ? targetUrl : item.pdfUrl;
        const savedPaper = await saveResearchPaper({
          ...item,
          pdfUrl,
          license: license || item.license,
          landingUrl: landingUrl || item.landingUrl,
          lastOpenedAt: Date.now(),
        });
        setReaderState({ paper: savedPaper, markdown: '' });
        return;
      }

      // Clean abstract fallback inside PaperReader
      const fallbackMarkdown = `# ${item.title}\n\n**Authors:** ${(item.authors || []).join(', ') || 'Unknown'}  \n**License:** ${license || 'Unknown'}  \n**Source:** ${item.source}\n\n---\n\n${item.abstract || 'No abstract provided. Use Open Original to view on the publisher landing page.'}`;
      const savedPaper = await saveResearchPaper({
        ...item,
        license: license || item.license,
        landingUrl: landingUrl || targetUrl || item.landingUrl,
        markdown: fallbackMarkdown,
        lastOpenedAt: Date.now(),
      });
      setReaderState({ paper: savedPaper, markdown: fallbackMarkdown });
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Open-Access Research Library
            </h2>
            <Tooltip text="Searches OpenAlex, arXiv, and Semantic Scholar simultaneously and resolves legal open-access full text." />
          </div>
          <span className="text-[11px] text-[var(--muted)]">
            OpenAlex &middot; arXiv &middot; Semantic Scholar &middot; Unpaywall
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search papers, DOIs, arXiv topics (e.g., FlashAttention, RAG, LoRA)..."
              aria-label="Search open-access papers"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] pl-9 pr-3 py-2 text-xs text-[var(--text)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-primary-fg)',
            }}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Search Papers
          </button>
        </form>

        {/* Quick Topic Chips & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[var(--line)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => runSearch(topic)}
                className="rounded-lg border border-[var(--line)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by work type"
              className="rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text)]"
            >
              <option value="all">All Types</option>
              <option value="paper">Papers</option>
              <option value="preprint">Preprints</option>
              <option value="book">Books</option>
              <option value="thesis">Theses</option>
              <option value="dataset">Datasets</option>
              <option value="code">Code &amp; Repos</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by source"
              className="rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text)]"
            >
              <option value="all">All Sources</option>
              <option value="openalex">OpenAlex</option>
              <option value="arxiv">arXiv</option>
              <option value="semanticscholar">Semantic Scholar</option>
              <option value="europepmc">Europe PMC</option>
              <option value="doaj">DOAJ</option>
              <option value="core">CORE</option>
              <option value="openlibrary">Open Library</option>
              <option value="zenodo">Zenodo</option>
              <option value="github">GitHub</option>
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filter by year"
              className="rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text)]"
            >
              <option value="">Any Year</option>
              <option value="2025">2025+</option>
              <option value="2024">2024+</option>
              <option value="2022">2022+</option>
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={oaOnly}
                onChange={(e) => setOaOnly(e.target.checked)}
                className="accent-cyan-500 cursor-pointer"
              />
              Open-Access Only
            </label>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-[16px] border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {sourcesFailed.length > 0 && (
        <div className="rounded-[16px] border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Partial results: {sourcesFailed.join(', ')} did not respond in time. Showing results from surviving open-access sources.
          </span>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : !hasSearched ? (
        <EmptyState
          icon={BookOpen}
          title="Search millions of open-access papers"
          description="Enter a topic above or click a quick topic chip to search OpenAlex, arXiv, and Semantic Scholar with automatic license & full-text resolution."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No open-access papers matched your query"
          description="Try unchecking 'Open-Access Only' or searching with broader keywords."
        />
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.slice(0, visibleCount).map((item, idx) => {
            const isBookmarked = bookmarkedUrls.has(item.landingUrl);
            const repos = findGithubRepoUrls(`${item.abstract || ''} ${item.title || ''}`);
            const watchHits = getItemWatchlistHits(item, watchlist);
            const companies = onSelectCompany
              ? extractMentionedCompanies(`${item.title || ''} ${item.abstract || ''}`, 2)
              : [];

            return (
              <article
                key={item.id}
                className={`rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3 ${idx >= 6 ? 'deferred-card' : ''}`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full border border-[var(--line)] bg-[var(--bg-surface-elevated)] font-medium text-[var(--text-secondary)] uppercase text-[10px]">
                        {(item.sources || [item.source]).join(' + ')}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full border font-semibold text-[10px]"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }}
                      >
                        {item.license || 'Open Access'}
                      </span>
                      {repos.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <Code2 className="h-3 w-3" />
                          Code Available
                        </span>
                      )}
                      {companies.map((comp) => (
                        <button
                          key={`c-${comp}`}
                          type="button"
                          onClick={() => onSelectCompany(comp)}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-[var(--line)] bg-[var(--bg-surface-elevated)] text-[var(--text)] cursor-pointer"
                        >
                          {comp}
                        </button>
                      ))}
                      {watchHits.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          Watching: {tag}
                        </span>
                      ))}
                    </div>

                    <span className="text-[var(--muted)] tabular-nums">
                      {item.year || 'Recent'} &middot; {item.citations || 0} citations
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--text)] leading-snug">
                    {item.title}
                  </h3>

                  {item.authors?.length > 0 && (
                    <p className="text-[11px] text-[var(--muted)] truncate">
                      {item.authors.join(', ')}
                    </p>
                  )}

                  {item.abstract && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                      {item.abstract}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--line)]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={openingId === item.id}
                      onClick={() => handleOpenPaper(item)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-primary-fg)',
                      }}
                    >
                      {openingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      Read Open-Access
                    </button>

                    {onToggleBookmark && item.landingUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBookmark({
                            id: item.id,
                            title: item.title,
                            url: item.landingUrl,
                            source: item.source,
                            publishedAt: item.year ? `${item.year}-01-01` : '',
                            timestamp: Date.now(),
                            collection: 'Research Papers',
                          })
                        }
                        className="min-h-[34px] inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
                        {isBookmarked ? 'Saved' : 'Save'}
                      </button>
                    )}
                  </div>

                  {item.landingUrl && (
                    <a
                      href={item.landingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text)]"
                    >
                      Original
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {results.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 30)}
              className="min-h-[40px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--text)] cursor-pointer"
            >
              Show more ({results.length - visibleCount} remaining)
            </button>
          </div>
        )}
        </>
      )}

      {/* Embedded Open-Access PDF Fallback Modal (no pdfjs-dist) */}
      {pdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={() => setPdfModal(null)} />
          <div
            role="dialog"
            aria-label={pdfModal.title}
            className="relative z-10 w-full max-w-5xl h-[88vh] rounded-[16px] border border-[var(--line)] bg-[var(--surface)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[var(--line)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text)] truncate">
                  {pdfModal.title}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  License: {pdfModal.license || 'Open Access'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={pdfModal.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  Open PDF <ExternalLink className="h-3 w-3" />
                </a>
                {pdfModal.landingUrl && (
                  <a
                    href={pdfModal.landingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--text)]"
                  >
                    Landing Page
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPdfModal(null)}
                  aria-label="Close PDF viewer"
                  className="p-1.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={pdfModal.pdfUrl}
              title={pdfModal.title}
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}

      {readerState && (
        <PaperReader
          paper={readerState.paper}
          markdown={readerState.markdown}
          settings={settings}
          onClose={() => setReaderState(null)}
        />
      )}
    </div>
  );
}
