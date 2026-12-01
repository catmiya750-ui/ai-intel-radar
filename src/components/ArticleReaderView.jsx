import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  Loader2,
  Sparkles,
  Lock,
  Calendar,
  User,
} from 'lucide-react';
import {
  generateEasySummary,
  loadEasySummaryCache,
} from '../utils/easySummarizer';
import { formatPublishedDate } from '../utils/dataFetcher';
import EasySummaryBox from './EasySummaryBox';
import VerifiedFactBadge from './VerifiedFactBadge';

const READER_CACHE_KEY = 'article_reader_cache_v1';

function loadReaderCache(url) {
  if (!url) return null;
  try {
    const raw = sessionStorage.getItem(READER_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map?.[url] || null;
  } catch {
    return null;
  }
}

function saveReaderCache(url, payload) {
  if (!url || !payload) return;
  try {
    const raw = sessionStorage.getItem(READER_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(map);
    if (keys.length > 40) {
      delete map[keys[0]];
    }
    map[url] = payload;
    sessionStorage.setItem(READER_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore sessionStorage quota issues
  }
}

export default function ArticleReaderView({
  article,
  onClose,
  settings,
  isBookmarked = false,
  onToggleBookmark,
}) {
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState(null);
  const [extractError, setExtractError] = useState('');
  const [leadImgHidden, setLeadImgHidden] = useState(false);

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    if (!article) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [article, onClose]);

  useEffect(() => {
    if (!article?.url) return;
    let cancelled = false;
    setLeadImgHidden(false);
    setExtractError('');

    const cachedSummary = loadEasySummaryCache({
      id: article.id,
      url: article.url,
      title: article.title,
      excerpt: article.excerpt || article.description || '',
    });
    setSummary(cachedSummary || null);

    const cachedReader = loadReaderCache(article.url);
    if (cachedReader) {
      setExtracted(cachedReader);
      setLoading(false);
      return;
    }

    setExtracted(null);
    setLoading(true);

    (async () => {
      try {
        const res = await fetch('/api/article-reader', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: article.url }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (data?.ok && data.article) {
          saveReaderCache(article.url, data.article);
          setExtracted(data.article);
        } else {
          setExtractError(
            data?.reason || 'This publisher restricts in-app reading.'
          );
        }
      } catch (err) {
        if (!cancelled) {
          setExtractError(
            err?.message || 'Unable to load full article in-app.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [article]);

  // Auto-generate local Easy Summary on fallback if user hasn't opened one yet
  useEffect(() => {
    if (!extractError || !article || summary) return;
    let cancelled = false;
    (async () => {
      const s = await generateEasySummary(
        {
          id: article.id,
          url: article.url,
          title: article.title,
          excerpt: article.excerpt || article.description || '',
        },
        { ...settings, aiProvider: 'free' }
      );
      if (!cancelled) setSummary(s);
    })();
    return () => {
      cancelled = true;
    };
  }, [extractError, article, summary, settings]);

  if (!article) return null;

  const hallucinationEnabled = settings?.hallucinationOptimizer?.enabled !== false;
  const displayTitle = extracted?.title || article.title;
  const displayByline = extracted?.byline || article.author || null;
  const displayDate =
    extracted?.publishedAt || article.publishedAt || article.timestamp;
  const leadImage =
    !leadImgHidden && (extracted?.leadImage || article.thumbnailUrl);
  const excerptFallback =
    article.excerpt ||
    article.description ||
    article.text ||
    article.abstract ||
    '';

  const handleToggleSummary = async () => {
    if (summary) {
      setSummary(null);
      return;
    }
    setLoadingSummary(true);
    try {
      const payloadText = extracted?.blocks
        ?.filter((b) => b.type === 'paragraph' || b.type === 'heading')
        .map((b) => b.text)
        .join('\n')
        .slice(0, 3500);
      const res = await generateEasySummary(
        {
          id: article.id,
          url: article.url,
          title: displayTitle,
          excerpt: payloadText || excerptFallback,
        },
        settings
      );
      setSummary(res);
    } finally {
      setLoadingSummary(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-xs drawer-scroll-contain"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full lg:w-[82vw] max-w-5xl bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col h-full animate-drawer-in">
        {/* Top Action Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </button>

            <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
              {article.publisher || article.source || 'Publisher'}
            </span>

            {displayDate && (
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                <Calendar className="h-3 w-3" />
                {formatPublishedDate(displayDate, article.timestamp)}
              </span>
            )}

            <VerifiedFactBadge
              score={summary?.factScore ?? article.scores?.credibility}
              breakdown={
                summary?.factBreakdown ||
                'Source credibility & citation verification'
              }
              enabled={hallucinationEnabled}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSummary}
              disabled={loadingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 px-3 py-1.5 text-xs font-medium text-violet-200 cursor-pointer"
            >
              {loadingSummary ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Easy Summary
            </button>

            {onToggleBookmark && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    id: article.id || article.url,
                    title: displayTitle,
                    url: article.url,
                    source: article.publisher || article.source || 'Article',
                    publishedAt: article.publishedAt,
                    timestamp: article.timestamp || Date.now(),
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  isBookmarked
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-zinc-100'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isBookmarked ? 'Saved' : 'Save'}
              </button>
            )}

            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-100"
            >
              Open Original Site
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Scrollable Reader Body */}
        <div className="flex-1 overflow-y-auto drawer-scroll-contain px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-3xl mx-auto space-y-6">
            {summary && (
              <EasySummaryBox
                summary={summary}
                originalText={excerptFallback || displayTitle}
                hallucinationEnabled={hallucinationEnabled}
                onClose={() => setSummary(null)}
              />
            )}

            {/* Article Header */}
            <div className="space-y-3 border-b border-zinc-800/80 pb-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100 leading-tight">
                {displayTitle}
              </h1>
              {displayByline && (
                <div className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <User className="h-3.5 w-3.5" />
                  <span>By {displayByline}</span>
                </div>
              )}
            </div>

            {leadImage && (
              <figure className="my-4">
                <img
                  src={leadImage}
                  alt={displayTitle}
                  onError={() => setLeadImgHidden(true)}
                  className="w-full max-h-[420px] object-cover rounded-xl border border-zinc-800 bg-zinc-900"
                />
              </figure>
            )}

            {loading ? (
              <div className="space-y-4 py-6">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  <span>Extracting clean article layout...</span>
                </div>
                <div className="h-4 bg-zinc-900 rounded animate-pulse w-full" />
                <div className="h-4 bg-zinc-900 rounded animate-pulse w-11/12" />
                <div className="h-4 bg-zinc-900 rounded animate-pulse w-4/5" />
                <div className="h-48 bg-zinc-900 rounded-xl animate-pulse w-full" />
              </div>
            ) : extracted?.blocks?.length > 0 ? (
              <div className="space-y-4 text-[15px] text-zinc-200 leading-relaxed">
                {extracted.blocks.map((block, idx) => {
                  if (block.type === 'heading') {
                    return block.level === 3 ? (
                      <h3
                        key={idx}
                        className="text-lg font-semibold text-zinc-100 pt-3"
                      >
                        {block.text}
                      </h3>
                    ) : (
                      <h2
                        key={idx}
                        className="text-xl font-bold text-zinc-100 pt-4"
                      >
                        {block.text}
                      </h2>
                    );
                  }

                  if (block.type === 'paragraph') {
                    return (
                      <p key={idx} className="text-zinc-300 leading-relaxed">
                        {block.text}
                      </p>
                    );
                  }

                  if (block.type === 'image') {
                    return (
                      <figure key={idx} className="my-6">
                        <img
                          src={block.src}
                          alt={block.alt || ''}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.closest('figure').style.display =
                              'none';
                          }}
                          className="w-full max-h-[460px] object-contain rounded-xl border border-zinc-800 bg-zinc-900"
                        />
                        {(block.caption || block.alt) && (
                          <figcaption className="text-xs text-zinc-400 mt-2 text-center">
                            {block.caption || block.alt}
                          </figcaption>
                        )}
                      </figure>
                    );
                  }

                  if (block.type === 'quote') {
                    return (
                      <blockquote
                        key={idx}
                        className="border-l-2 border-cyan-500/60 pl-4 py-1 italic text-zinc-300 bg-zinc-900/50 rounded-r-lg"
                      >
                        {block.text}
                      </blockquote>
                    );
                  }

                  if (block.type === 'code') {
                    return (
                      <pre
                        key={idx}
                        className="rounded-xl bg-zinc-900 border border-zinc-800 p-4 overflow-x-auto text-xs text-zinc-200 font-mono"
                      >
                        <code>{block.text}</code>
                      </pre>
                    );
                  }

                  if (block.type === 'list') {
                    return (
                      <ul
                        key={idx}
                        className="list-disc pl-6 space-y-1.5 text-zinc-300"
                      >
                        {block.items.map((li, liIdx) => (
                          <li key={liIdx}>{li}</li>
                        ))}
                      </ul>
                    );
                  }

                  return null;
                })}
              </div>
            ) : (
              /* Graceful Paywall / Blocked-Site Fallback */
              <div className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-5 space-y-4">
                <div className="flex items-start gap-2.5 text-amber-300 text-xs">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      {extractError ||
                        'This publisher restricts in-app reading.'}
                    </div>
                    <p className="text-zinc-400 mt-1">
                      Showing the available RSS / HN excerpt and Easy Summary below.
                    </p>
                  </div>
                </div>

                {excerptFallback && (
                  <p className="text-sm text-zinc-300 leading-relaxed border-t border-zinc-800 pt-3">
                    {excerptFallback}
                  </p>
                )}

                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-zinc-950"
                >
                  This publisher restricts in-app reading — Open Original Article
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
