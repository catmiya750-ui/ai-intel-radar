import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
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
  Download,
  FileCode2,
  BookOpenText,
} from 'lucide-react';
import {
  generateEasySummary,
  loadEasySummaryCache,
} from '../utils/easySummarizer';
import { formatPublishedDate } from '../utils/dataFetcher';
import EasySummaryBox from './EasySummaryBox';
import VerifiedFactBadge from './VerifiedFactBadge';

const READER_CACHE_KEY = 'article_reader_md_cache_v1';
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

function slugifyTitle(title = 'article') {
  return (
    String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'article'
  );
}

export function SmartArticleImage({
  src,
  alt = '',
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
    <span className="my-6 flex flex-col items-center">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={handleLoad}
        onError={() => setHidden(true)}
        className="max-h-[440px] w-auto max-w-full mx-auto object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      />
      {alt && alt !== 'Article image' && (
        <span className="mt-2 text-xs text-[var(--text-muted)] text-center">
          {alt}
        </span>
      )}
    </span>
  );
}

function FencedCodeBlock({ children }) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef(null);

  const handleCopy = async () => {
    const codeText = preRef.current?.innerText || '';
    if (!codeText) return;
    try {
      await navigator.clipboard.writeText(codeText);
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
      <pre
        ref={preRef}
        className="rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-4 pr-20 overflow-x-auto font-mono text-sm text-[var(--text-primary)]"
      >
        {children}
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

  const [viewMode, setViewMode] = useState('reader'); // 'reader' | 'raw'
  const [copiedMd, setCopiedMd] = useState(false);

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
    setViewMode('reader');

    const cachedSummary = loadEasySummaryCache({
      id: article.id,
      url: article.url,
      title: article.title,
      excerpt: article.excerpt || article.description || '',
    });
    setSummary(cachedSummary || null);

    const cachedReader = loadReaderCache(article.url);
    if (cachedReader && typeof cachedReader.markdown === 'string') {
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
        if (data?.ok && data.article?.markdown) {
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
        // Ignore Pexels failures
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [article, extracted, loading, settings?.pexelsApiKey]);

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

  const markdownComponents = useMemo(
    () => ({
      h2: ({ children }) => (
        <h2 className="text-xl font-semibold mt-8 mb-3 tracking-tight text-[var(--text-primary)]">
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 className="text-lg font-semibold mt-7 mb-2.5 tracking-tight text-[var(--text-primary)]">
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="text-base font-semibold mt-6 mb-2 tracking-tight text-[var(--text-primary)]">
          {children}
        </h4>
      ),
      p: ({ children }) => (
        <p className="text-[17px] leading-[1.75] text-[var(--text-primary)]/90 mb-5">
          {children}
        </p>
      ),
      a: ({ href, children }) => (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:opacity-80"
          style={{ color: 'var(--accent-primary)' }}
        >
          {children}
        </a>
      ),
      blockquote: ({ children }) => (
        <blockquote className="border-l-2 border-[var(--accent-primary)] pl-4 italic text-[var(--text-secondary)] my-6">
          {children}
        </blockquote>
      ),
      ul: ({ children }) => (
        <ul className="list-disc pl-6 space-y-2 mb-5 text-[17px] leading-[1.7] text-[var(--text-primary)]/90">
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="list-decimal pl-6 space-y-2 mb-5 text-[17px] leading-[1.7] text-[var(--text-primary)]/90">
          {children}
        </ol>
      ),
      pre: ({ children }) => <FencedCodeBlock>{children}</FencedCodeBlock>,
      code: ({ className, children, ...props }) => {
        const isBlock = Boolean(className);
        if (isBlock) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        }
        return (
          <code
            className="rounded px-1.5 py-0.5 font-mono text-[0.9em] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
            {...props}
          >
            {children}
          </code>
        );
      },
      table: ({ children }) => (
        <div className="my-6 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full text-left text-sm border-collapse">
            {children}
          </table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]">
          {children}
        </thead>
      ),
      th: ({ children }) => (
        <th className="px-3 py-2 font-semibold border-b border-[var(--border-subtle)]">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="px-3 py-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
          {children}
        </td>
      ),
      img: ({ src, alt }) => (
        <SmartArticleImage src={src} alt={alt || ''} variant="inline" />
      ),
    }),
    []
  );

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

  const exportableMarkdown = (() => {
    const frontmatter = [
      '---',
      `title: "${String(displayTitle).replace(/"/g, '\\"')}"`,
      `source: "${article.url}"`,
      `publisher: "${article.publisher || article.source || ''}"`,
      displayByline ? `author: "${displayByline}"` : null,
      displayDate ? `published: "${displayDate}"` : null,
      '---',
      '',
    ]
      .filter((line) => line !== null)
      .join('\n');

    const body =
      extracted?.markdown || `# ${displayTitle}\n\n${excerptFallback}`;
    return `${frontmatter}# ${displayTitle}\n\n${body}\n`;
  })();

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(
      Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100))
    );
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(exportableMarkdown);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([exportableMarkdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slugifyTitle(displayTitle)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleToggleSummary = async () => {
    if (summary) {
      setSummary(null);
      return;
    }
    setLoadingSummary(true);
    try {
      const res = await generateEasySummary(
        {
          id: article.id,
          url: article.url,
          title: displayTitle,
          excerpt: extracted?.markdown?.slice(0, 3500) || excerptFallback,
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
          className="sticky top-0 z-20 px-4 sm:px-6 py-3 border-b backdrop-blur-md flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 flex-wrap">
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

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Toggle: Reader | Raw .md */}
            <div
              className="inline-flex rounded-lg border p-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('reader')}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer"
                style={
                  viewMode === 'reader'
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-primary-fg)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <BookOpenText className="h-3 w-3" />
                Reader
              </button>
              <button
                type="button"
                onClick={() => setViewMode('raw')}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer"
                style={
                  viewMode === 'raw'
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-primary-fg)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <FileCode2 className="h-3 w-3" />
                Raw .md
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Copy Markdown with YAML header"
            >
              {copiedMd ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy .md
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Download .md file"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </button>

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

            {viewMode === 'raw' ? (
              <pre className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-4 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                {exportableMarkdown}
              </pre>
            ) : (
              <>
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
                      <span>Extracting clean Markdown article...</span>
                    </div>
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-full" />
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-11/12" />
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-4/5" />
                    <div className="h-48 bg-[var(--bg-surface-elevated)] rounded-xl animate-pulse w-full" />
                  </div>
                ) : extracted?.markdown ? (
                  <div>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {extracted.markdown}
                    </ReactMarkdown>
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
              </>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
