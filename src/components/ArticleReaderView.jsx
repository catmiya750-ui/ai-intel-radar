import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  Loader2,
  Sparkles,
  Lock,
  Calendar,
  User,
  Clock,
  Copy,
  Check,
} from 'lucide-react';
import {
  generateEasySummary,
  loadEasySummaryCache,
} from '../utils/easySummarizer';
import { formatPublishedDate } from '../utils/dataFetcher';
import EasySummaryBox from './EasySummaryBox';
import VerifiedFactBadge from './VerifiedFactBadge';

const READER_CACHE_KEY = 'article_reader_cache_v1';
const PEXELS_CACHE_KEY = 'article_reader_pexels_cache_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 3600 * 1000;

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

function loadPexelsCache(queryKey) {
  if (!queryKey) return null;
  try {
    const raw = localStorage.getItem(PEXELS_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const entry = map?.[queryKey];
    if (!entry) return null;
    if (Date.now() - (entry.savedAt || 0) > TWENTY_FOUR_HOURS_MS) return null;
    return entry.src || null;
  } catch {
    return null;
  }
}

function savePexelsCache(queryKey, src) {
  if (!queryKey || !src) return;
  try {
    const raw = localStorage.getItem(PEXELS_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[queryKey] = { src, savedAt: Date.now() };
    localStorage.setItem(PEXELS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function SmartArticleImage({
  src,
  alt = '',
  caption = '',
  variant = 'inline',
  attribution = null,
}) {
  const [hidden, setHidden] = useState(false);

  if (!src || hidden) return null;

  const handleLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth < 320 || naturalHeight < 160) {
      setHidden(true);
    }
  };

  if (variant === 'lead') {
    return (
      <figure className="my-6">
        <img
          src={src}
          alt={alt}
          onLoad={handleLoad}
          onError={() => setHidden(true)}
          className="w-full max-h-[380px] aspect-[16/9] object-cover rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        />
        {attribution && (
          <figcaption className="mt-1.5 text-[11px] text-[var(--text-muted)] text-right">
            {attribution}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <figure className="my-7 flex flex-col items-center">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={handleLoad}
        onError={() => setHidden(true)}
        className="max-h-[440px] w-auto max-w-full object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      />
      {(caption || alt) && (
        <figcaption className="mt-2 text-xs text-[var(--text-muted)] text-center">
          {caption || alt}
        </figcaption>
      )}
    </figure>
  );
}

function CodeBlock({ text }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="relative my-6">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        aria-label="Copy code block"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-emerald-400" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            Copy
          </>
        )}
      </button>
      <pre className="rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-4 pr-20 overflow-x-auto font-mono text-sm text-[var(--text-primary)]">
        <code>{text}</code>
      </pre>
    </div>
  );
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
  const [pexelsFallbackUrl, setPexelsFallbackUrl] = useState(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const scrollContainerRef = useRef(null);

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
    setExtractError('');
    setPexelsFallbackUrl(null);
    setScrollProgress(0);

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

  // Optional Free Pexels Fallback when article has no valid leadImage
  useEffect(() => {
    if (!article || loading) return;
    const existingLead = extracted?.leadImage || article.thumbnailUrl;
    const apiKey = settings?.pexelsApiKey?.trim();
    if (existingLead || !apiKey) return;

    const query =
      article.subjectCategory ||
      article.categories?.[0] ||
      article.title?.split(' ').slice(0, 4).join(' ') ||
      'technology';
    const cacheKey = query.toLowerCase().trim();
    const cached = loadPexelsCache(cacheKey);
    if (cached) {
      setPexelsFallbackUrl(cached);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(
            query
          )}&orientation=landscape&per_page=1`,
          {
            headers: { Authorization: apiKey },
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        const photoUrl = data?.photos?.[0]?.src?.landscape || null;
        if (!cancelled && photoUrl) {
          savePexelsCache(cacheKey, photoUrl);
          setPexelsFallbackUrl(photoUrl);
        }
      } catch {
        // Ignore Pexels fetch failures
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [article, extracted, loading, settings?.pexelsApiKey]);

  // Auto-generate local Easy Summary on fallback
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
  const displayCategory =
    article.subjectCategory || article.categories?.[0] || article.kind || null;
  const readingTimeMinutes = extracted?.readingTimeMinutes || null;
  const leadImage =
    extracted?.leadImage || article.thumbnailUrl || pexelsFallbackUrl || null;
  const leadAttribution =
    !extracted?.leadImage && !article.thumbnailUrl && pexelsFallbackUrl
      ? 'Photo via Pexels'
      : null;

  const excerptFallback =
    article.excerpt ||
    article.description ||
    article.text ||
    article.abstract ||
    '';

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)));
  };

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

      <div
        className="relative z-10 w-full lg:w-[82vw] max-w-5xl border-l shadow-2xl flex flex-col h-full animate-drawer-in"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* 2px Sticky Reading Progress Bar */}
        <div className="h-[2px] w-full bg-transparent shrink-0">
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${scrollProgress}%`,
              backgroundColor: 'var(--accent-primary)',
            }}
          />
        </div>

        {/* Sticky Top Action Bar */}
        <header
          className="sticky top-0 z-20 px-4 sm:px-6 py-3.5 border-b backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <span
              className="text-[11px] font-medium px-2.5 py-1 rounded-md border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {article.publisher || article.source || 'Publisher'}
            </span>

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
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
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
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: isBookmarked
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface)',
                  borderColor: isBookmarked
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isBookmarked ? 'Saved' : 'Bookmark'}
              </button>
            )}

            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              Open Original
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Scrollable Editorial Reading Column */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto drawer-scroll-contain"
        >
          <article className="max-w-[68ch] mx-auto px-4 sm:px-6 py-8">
            {summary && (
              <div className="mb-6">
                <EasySummaryBox
                  summary={summary}
                  originalText={excerptFallback || displayTitle}
                  hallucinationEnabled={hallucinationEnabled}
                  onClose={() => setSummary(null)}
                />
              </div>
            )}

            {/* Editorial Article Header */}
            <header className="space-y-3 border-b border-[var(--border-subtle)] pb-5 mb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                {displayCategory && (
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {displayCategory}
                  </span>
                )}
                <span className="font-medium text-[var(--text-primary)]">
                  {article.publisher || article.source || 'Publisher'}
                </span>
                {displayDate && (
                  <span className="inline-flex items-center gap-1">
                    <span>&middot;</span>
                    <Calendar className="h-3 w-3" />
                    {formatPublishedDate(displayDate, article.timestamp)}
                  </span>
                )}
                {readingTimeMinutes && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <span>&middot;</span>
                    <Clock className="h-3 w-3" />
                    {readingTimeMinutes} min read
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-[var(--text-primary)]">
                {displayTitle}
              </h1>

              {displayByline && (
                <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <User className="h-3.5 w-3.5" />
                  <span>By {displayByline}</span>
                </div>
              )}
            </header>

            {leadImage && (
              <SmartArticleImage
                src={leadImage}
                alt={displayTitle}
                variant="lead"
                attribution={leadAttribution}
              />
            )}

            {loading ? (
              <div className="space-y-4 py-6">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Extracting clean editorial layout...</span>
                </div>
                <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-full" />
                <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-11/12" />
                <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-4/5" />
                <div className="h-48 bg-[var(--bg-surface-elevated)] rounded-xl animate-pulse w-full" />
              </div>
            ) : extracted?.blocks?.length > 0 ? (
              <div>
                {extracted.blocks.map((block, idx) => {
                  if (block.type === 'heading') {
                    return block.level === 3 ? (
                      <h3
                        key={idx}
                        className="text-lg font-semibold mt-7 mb-2.5 tracking-tight text-[var(--text-primary)]"
                      >
                        {block.text}
                      </h3>
                    ) : (
                      <h2
                        key={idx}
                        className="text-xl font-semibold mt-8 mb-3 tracking-tight text-[var(--text-primary)]"
                      >
                        {block.text}
                      </h2>
                    );
                  }

                  if (block.type === 'paragraph') {
                    return (
                      <p
                        key={idx}
                        className="text-[17px] leading-[1.75] text-[var(--text-primary)]/90 mb-5"
                      >
                        {block.text}
                      </p>
                    );
                  }

                  if (block.type === 'image') {
                    return (
                      <SmartArticleImage
                        key={idx}
                        src={block.src}
                        alt={block.alt || ''}
                        caption={block.caption || ''}
                        variant="inline"
                      />
                    );
                  }

                  if (block.type === 'quote') {
                    return (
                      <blockquote
                        key={idx}
                        className="border-l-2 border-[var(--accent-primary)] pl-4 italic text-[var(--text-secondary)] my-6 text-[16px] leading-relaxed"
                      >
                        {block.text}
                      </blockquote>
                    );
                  }

                  if (block.type === 'code') {
                    return <CodeBlock key={idx} text={block.text} />;
                  }

                  if (block.type === 'list') {
                    const ListTag = block.ordered ? 'ol' : 'ul';
                    return (
                      <ListTag
                        key={idx}
                        className={`${
                          block.ordered ? 'list-decimal' : 'list-disc'
                        } pl-6 space-y-2 mb-5 text-[17px] leading-[1.7] text-[var(--text-primary)]/90`}
                      >
                        {block.items.map((li, liIdx) => (
                          <li key={liIdx}>{li}</li>
                        ))}
                      </ListTag>
                    );
                  }

                  return null;
                })}
              </div>
            ) : (
              /* Graceful Paywall / Blocked-Site Fallback */
              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
                <div className="flex items-start gap-2.5 text-amber-400 text-xs">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      {extractError ||
                        'This publisher restricts in-app reading.'}
                    </div>
                    <p className="text-[var(--text-secondary)] mt-1">
                      Showing the available RSS / HN excerpt and Easy Summary below.
                    </p>
                  </div>
                </div>

                {excerptFallback && (
                  <p className="text-[16px] text-[var(--text-primary)]/90 leading-[1.75] border-t border-[var(--border-subtle)] pt-3">
                    {excerptFallback}
                  </p>
                )}

                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  This publisher restricts in-app reading — Open Original Article
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
