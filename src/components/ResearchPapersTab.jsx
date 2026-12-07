import { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronUp,
  Loader2,
  Users,
  Sparkles,
  Code2,
  FolderOpen,
} from 'lucide-react';
import { formatPublishedDate } from '../utils/dataFetcher';
import { scorePrimaryItem } from '../utils/factVerifier';
import { generateEasySummary, loadEasySummaryCache } from '../utils/easySummarizer';
import DensityToggle from './DensityToggle';
import EmptyStateCard from './EmptyStateCard';
import VerifiedFactBadge from './VerifiedFactBadge';
import EasySummaryBox from './EasySummaryBox';
import ResearchLibrary from '../features/research/ResearchLibrary';
import LibraryView from '../features/research/LibraryView';
import { getItemWatchlistHits } from '../utils/watchlist';
import { extractMentionedCompanies } from '../utils/companyMatcher';
import { findGithubRepoUrls } from '../utils/paperHelpers';

export default function ResearchPapersTab({
  papers,
  isLoading,
  density,
  onChangeDensity,
  searchQuery,
  settings,
  hallucinationEnabled = true,
  bookmarkedUrls,
  onToggleBookmark,
  watchlist = [],
  onSelectCompany,
  onOpenArticle,
}) {
  const [viewMode, setViewMode] = useState('library'); // 'library' | 'preprints'
  const [sourceFilter, setSourceFilter] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [easySummaries, setEasySummaries] = useState({});
  const [loadingSummaryIds, setLoadingSummaryIds] = useState(() => new Set());

  const handleEasySummary = async (paper) => {
    const key = paper.id || paper.url;
    if (easySummaries[key]) {
      setEasySummaries((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    const cached = loadEasySummaryCache(paper);
    if (cached) {
      setEasySummaries((prev) => ({ ...prev, [key]: cached }));
      return;
    }
    setLoadingSummaryIds((prev) => new Set(prev).add(key));
    try {
      const res = await generateEasySummary(paper, settings);
      setEasySummaries((prev) => ({ ...prev, [key]: res }));
    } finally {
      setLoadingSummaryIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const toggleAbstract = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return papers
      .map((p) => ({ ...p, ...scorePrimaryItem(p) }))
      .filter((paper) => {
        if (verifiedOnly && paper.factScore < 90) return false;
        if (sourceFilter !== 'All' && paper.source !== sourceFilter) {
          return false;
        }
        if (!q) return true;
        return (
          paper.title?.toLowerCase().includes(q) ||
          paper.abstract?.toLowerCase().includes(q) ||
          paper.authors?.some((a) => a.toLowerCase().includes(q)) ||
          paper.tags?.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [papers, sourceFilter, verifiedOnly, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('library')}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              viewMode === 'library'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <BookOpen className="h-3.5 w-3.5" />
            Search Open-Access Library
          </button>
          <button
            type="button"
            onClick={() => setViewMode('saved')}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              viewMode === 'saved'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Saved Library
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preprints')}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              viewMode === 'preprints'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Sparkles className="h-3.5 w-3.5" />
            Daily Preprints (arXiv &amp; HF)
          </button>
        </div>
      </div>

      {viewMode === 'library' ? (
        <ResearchLibrary
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={onToggleBookmark}
          onOpenArticle={onOpenArticle}
          watchlist={watchlist}
          onSelectCompany={onSelectCompany}
          settings={settings}
        />
      ) : viewMode === 'saved' ? (
        <LibraryView
          settings={settings}
          onSwitchToSearch={() => setViewMode('library')}
        />
      ) : (
        <>
      {/* Header */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-100">
                Research &amp; Papers
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700">
                {filteredPapers.length} Papers
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Latest preprints from arXiv (<code className="text-xs text-slate-300">cs.AI</code>,{' '}
              <code className="text-xs text-slate-300">cs.LG</code>,{' '}
              <code className="text-xs text-slate-300">cs.CL</code>) and Hugging Face Daily Papers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVerifiedOnly((prev) => !prev)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
              verifiedOnly
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ✓ Verified Only (90%+)
          </button>
          <DensityToggle density={density} onChange={onChangeDensity} />
          {['All', 'arXiv', 'HF Daily Papers'].map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(src)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                sourceFilter === src
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {src}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {isLoading && papers.length === 0 ? (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 p-12 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          <span className="text-sm">Fetching arXiv &amp; Hugging Face Daily Papers...</span>
        </div>
      ) : filteredPapers.length === 0 ? (
        <EmptyStateCard
          icon={BookOpen}
          title="No matching research papers"
          description="Try clearing your search filter or switching between arXiv and HF Daily Papers."
        />
      ) : density === 'compact' ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/80 overflow-hidden">
          {filteredPapers.map((paper) => {
            const isBookmarked = bookmarkedUrls.has(paper.url);
            return (
              <div
                key={paper.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-900 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 shrink-0">
                    {paper.source}
                  </span>
                  <a
                    href={paper.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-zinc-100 hover:underline truncate"
                  >
                    {paper.title}
                  </a>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden md:inline text-[11px] text-zinc-500">
                    {formatPublishedDate(paper.publishedAt, paper.timestamp)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(paper)}
                    className={`cursor-pointer ${
                      isBookmarked ? 'text-amber-300' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`} />
                  </button>
                  {paper.pdfUrl && (
                    <a
                      href={paper.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      PDF
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPapers.map((paper, idx) => {
            const expanded = expandedIds.has(paper.id);
            const isBookmarked = bookmarkedUrls.has(paper.url);
            const authorPreview =
              paper.authors?.length > 4
                ? `${paper.authors.slice(0, 4).join(', ')} +${paper.authors.length - 4} more`
                : paper.authors?.join(', ') || 'Authors not listed';

            return (
              <article
                key={paper.id}
                className={`rounded-xl bg-zinc-900/90 hover:border-zinc-700 border border-zinc-800/80 p-5 space-y-3 transition-colors ${
                  idx >= 6 ? 'deferred-card' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        paper.source === 'HF Daily Papers'
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                          : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/25'
                      }`}
                    >
                      {paper.source}
                    </span>
                    {paper.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/80"
                      >
                        {tag}
                      </span>
                    ))}
                    {typeof paper.upvotes === 'number' && (
                      <span className="text-[11px] text-emerald-400 font-medium">
                        ▲ {paper.upvotes} upvotes
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {findGithubRepoUrls(`${paper.abstract || ''} ${paper.title || ''} ${paper.url || ''}`).length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <Code2 className="h-3 w-3" />
                        Code Available
                      </span>
                    )}
                    {onSelectCompany &&
                      extractMentionedCompanies(`${paper.title || ''} ${paper.abstract || ''}`, 2).map((comp) => (
                        <button
                          key={`c-${comp}`}
                          type="button"
                          onClick={() => onSelectCompany(comp)}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 hover:border-cyan-400 text-zinc-200 cursor-pointer"
                        >
                          {comp}
                        </button>
                      ))}
                    {getItemWatchlistHits(paper, watchlist).slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent-primary)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        Watching: {tag}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Calendar className="h-3 w-3" />
                      {formatPublishedDate(paper.publishedAt, paper.timestamp)}
                    </span>
                    <VerifiedFactBadge
                      score={paper.factScore}
                      breakdown={paper.factBreakdown}
                      enabled={hallucinationEnabled}
                    />
                  </div>
                </div>

                <h2 className="text-base font-semibold text-slate-100 leading-snug">
                  <a
                    href={paper.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-indigo-300 transition-colors"
                  >
                    {paper.title}
                  </a>
                </h2>

                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Users className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{authorPreview}</span>
                </div>

                {expanded && paper.abstract && (
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 text-xs text-slate-300 leading-relaxed">
                    {paper.abstract}
                  </div>
                )}

                {easySummaries[paper.id || paper.url] && (
                  <EasySummaryBox
                    summary={easySummaries[paper.id || paper.url]}
                    originalText={paper.abstract || paper.title}
                    hallucinationEnabled={hallucinationEnabled}
                    onClose={() =>
                      setEasySummaries((prev) => {
                        const next = { ...prev };
                        delete next[paper.id || paper.url];
                        return next;
                      })
                    }
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleAbstract(paper.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                    >
                      {expanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5 text-indigo-400" />
                          Hide Abstract
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5 text-indigo-400" />
                          Show Abstract
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEasySummary(paper)}
                      disabled={loadingSummaryIds.has(paper.id || paper.url)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 px-2.5 py-1.5 text-xs font-medium text-violet-300 transition-colors cursor-pointer"
                    >
                      {loadingSummaryIds.has(paper.id || paper.url) ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      Easy Summary
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleBookmark(paper)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-300' : ''}`}
                      />
                      {isBookmarked ? 'Saved' : 'Bookmark'}
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {paper.pdfUrl && (
                      <a
                        href={paper.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    )}
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                      arXiv
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
