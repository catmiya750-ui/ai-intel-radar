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
  Copy,
  Check,
  Download,
  FileCode2,
  BookOpenText,
  Wand2,
  ListTree,
  ChevronDown,
  ChevronUp,
  Volume2,
  Play,
  Pause,
  Square,
  Highlighter,
  MessageSquareText,
  Send,
  Code2,
  Layers,
} from 'lucide-react';
import { answerQuestionFromText } from '../services/readerQa';
import {
  findGithubRepoUrls,
  generatePaperBreakdown,
  isResearchPaperItem,
  loadPaperBreakdownCache,
} from '../utils/paperHelpers';
import {
  loadOfflineReaderArticle,
  saveOfflineReaderArticle,
} from '../utils/offlineReaderCache';
import {
  generateEasySummary,
  loadEasySummaryCache,
} from '../utils/easySummarizer';
import {
  extractH2Headings,
  formatArticleWithFreeLlm,
  formatRuleBasedMarkdown,
  hasConfiguredAiKey,
  loadFormattedArticleCache,
  saveFormattedArticleCache,
  slugifySectionHeading,
} from '../services/articleMarkdownFormatter';
import { formatPublishedDate } from '../utils/dataFetcher';
import { PRODUCT_NAME } from '../constants/branding';
import EasySummaryBox from './EasySummaryBox';
import VerifiedFactBadge from './VerifiedFactBadge';

const READER_CACHE_KEY = 'article_reader_md_cache_v2';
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

function getNodeText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (node && typeof node === 'object' && node.props?.children) {
    return getNodeText(node.props.children);
  }
  return '';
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

  const codeChild = Array.isArray(children) ? children[0] : children;
  const className = codeChild?.props?.className || '';
  const langMatch = className.match(/(?:language-|lang-)([a-z0-9_+-]+)/i);
  const lang = langMatch?.[1] || 'code';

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
    <div className="my-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-muted)]">
        <span className="font-mono uppercase tracking-wider">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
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
      </div>
      <pre
        ref={preRef}
        className="p-4 overflow-x-auto font-mono text-sm text-[var(--text-primary)]"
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
  savedHighlights = [],
  onAddHighlight,
}) {
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState(null);
  const [extractError, setExtractError] = useState('');
  const [pexelsFallbackUrl, setPexelsFallbackUrl] = useState(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [viewMode, setViewMode] = useState('formatted'); // 'formatted' | 'original' | 'raw'
  const [copiedMd, setCopiedMd] = useState(false);
  const [tocOpen, setTocOpen] = useState(true);

  const [formattedData, setFormattedData] = useState(null);
  const [isBeautifying, setIsBeautifying] = useState(false);

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [speechState, setSpeechState] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [speechRate, setSpeechRate] = useState(1);
  const [selectedQuote, setSelectedQuote] = useState('');
  const [qaOpen, setQaOpen] = useState(false);
  const [qaQuestion, setQaQuestion] = useState('');
  const [qaAnswer, setQaAnswer] = useState(null);
  const [qaLoading, setQaLoading] = useState(false);
  const [paperBreakdown, setPaperBreakdown] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const scrollContainerRef = useRef(null);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechState('idle');
  };

  useEffect(() => {
    if (!article) return;
    const onKey = (e) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;

      if (e.key === 'Escape') {
        stopSpeech();
        onClose?.();
        return;
      }
      if (!isTyping && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleTogglePlayPause();
      }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      stopSpeech();
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [article, onClose]);

  // 1. Extract article & check session cache
  useEffect(() => {
    if (!article?.url) return;
    let cancelled = false;
    setExtractError('');
    setPexelsFallbackUrl(null);
    setScrollProgress(0);
    setViewMode('formatted');
    setSelectedQuote('');
    setQaOpen(false);
    setQaQuestion('');
    setQaAnswer(null);
    setPaperBreakdown(loadPaperBreakdownCache(article.url));
    stopSpeech();

    const cachedFormatted = loadFormattedArticleCache(article);
    setFormattedData(cachedFormatted || null);

    const cachedSummary = loadEasySummaryCache({
      id: article.id,
      url: article.url,
      title: article.title,
      excerpt: article.excerpt || article.description || '',
    });
    setSummary(cachedSummary || null);

    if (typeof article.markdown === 'string' && article.markdown.trim()) {
      setExtracted({
        markdown: article.markdown,
        title: article.title,
        byline: article.publisher || article.source || '',
      });
      setLoading(false);
      return;
    }

    const cachedReader = loadReaderCache(article.url) || loadOfflineReaderArticle(article.url);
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
          saveOfflineReaderArticle(article.url, data.article);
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

  // 2. Two-layer automatic Markdown formatting (0ms Rule-Based -> Background Free LLM)
  useEffect(() => {
    if (!article || !extracted?.markdown) return;
    let cancelled = false;

    const cached = loadFormattedArticleCache({
      url: article.url,
      canonicalUrl: article.canonicalUrl,
    });
    if (cached?.isAiFormatted && cached?.markdown) {
      setFormattedData(cached);
      return;
    }

    // Layer C: Instant deterministic formatting (0ms)
    const ruleMd = formatRuleBasedMarkdown(
      extracted.markdown,
      extracted.title || article.title
    );
    const localPayload = {
      mode: 'free',
      isAiFormatted: false,
      markdown: ruleMd,
      headings: extractH2Headings(ruleMd),
    };
    setFormattedData(localPayload);
    saveFormattedArticleCache(
      { url: article.url, canonicalUrl: article.canonicalUrl },
      localPayload
    );

    // Layer B: Background Free LLM formatting if configured
    if (!hasConfiguredAiKey(settings)) return;

    setIsBeautifying(true);
    (async () => {
      try {
        const aiResult = await formatArticleWithFreeLlm(
          {
            url: article.url,
            canonicalUrl: article.canonicalUrl,
            title: extracted.title || article.title,
            markdown: extracted.markdown,
          },
          settings
        );
        if (!cancelled && aiResult?.markdown) {
          setFormattedData(aiResult);
        }
      } finally {
        if (!cancelled) setIsBeautifying(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [article, extracted, settings]);

  // 3. Optional Pexels lead image fallback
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

  // 4. Auto Easy Summary on paywall/block fallback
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
      h2: ({ children }) => {
        const text = getNodeText(children);
        const id = slugifySectionHeading(text);
        return (
          <h2
            id={id}
            className="text-xl font-bold mt-10 mb-4 pb-2 border-b border-[var(--border-subtle)] flex items-center gap-2.5 text-[var(--text-primary)] scroll-mt-20"
          >
            <span
              className="h-5 w-1 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--accent-primary)' }}
              aria-hidden="true"
            />
            <span>{children}</span>
          </h2>
        );
      },
      h3: ({ children }) => (
        <h3 className="text-lg font-semibold mt-7 mb-2.5 text-[var(--text-primary)]">
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="text-base font-semibold mt-6 mb-2 text-[var(--text-primary)]">
          {children}
        </h4>
      ),
      p: ({ children }) => (
        <p className="text-[16.5px] leading-[1.78] text-[var(--text-primary)]/90 mb-5">
          {children}
        </p>
      ),
      strong: ({ children }) => (
        <strong className="font-semibold text-[var(--text-primary)]">
          {children}
        </strong>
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
        <blockquote className="bg-[var(--accent-soft)] border-l-4 border-[var(--accent-primary)] rounded-r-xl px-5 py-4 my-6 text-[var(--text-primary)] [&>p]:mb-0 [&>p]:text-[15.5px] [&>p]:leading-relaxed">
          {children}
        </blockquote>
      ),
      ul: ({ children }) => (
        <ul className="space-y-2.5 my-5 pl-5 list-disc marker:text-[var(--accent-primary)] text-[16.5px] leading-[1.75] text-[var(--text-primary)]/90">
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="space-y-2.5 my-5 pl-5 list-decimal marker:text-[var(--accent-primary)] text-[16.5px] leading-[1.75] text-[var(--text-primary)]/90">
          {children}
        </ol>
      ),
      hr: () => <hr className="my-8 border-[var(--border-subtle)]" />,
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
            className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] font-mono text-[0.9em] text-[var(--accent-primary)]"
            {...props}
          >
            {children}
          </code>
        );
      },
      table: ({ children }) => (
        <div className="rounded-xl border border-[var(--border-subtle)] overflow-x-auto my-6">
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
      tr: ({ children }) => (
        <tr className="even:bg-[var(--bg-surface-elevated)]/40">{children}</tr>
      ),
      th: ({ children }) => (
        <th className="px-3.5 py-2.5 font-semibold border-b border-[var(--border-subtle)]">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
          {children}
        </td>
      ),
      img: ({ src, alt }) => (
        <SmartArticleImage src={src} alt={alt || ''} variant="inline" />
      ),
    }),
    []
  );

  const activeMarkdown =
    viewMode === 'original'
      ? extracted?.markdown || ''
      : formattedData?.markdown || extracted?.markdown || '';

  const tocHeadings = useMemo(
    () => extractH2Headings(activeMarkdown),
    [activeMarkdown]
  );

  if (!article) return null;

  const hallucinationEnabled = settings?.hallucinationOptimizer?.enabled !== false;
  const displayTitle = extracted?.title || article.title;
  const displayPublisher =
    extracted?.publisher || article.publisher || article.source || 'Publisher';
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
      `publisher: "${displayPublisher}"`,
      displayByline ? `author: "${displayByline}"` : null,
      displayDate ? `published: "${displayDate}"` : null,
      '---',
      '',
    ]
      .filter((line) => line !== null)
      .join('\n');

    const body = activeMarkdown || excerptFallback;
    return `${frontmatter}# ${displayTitle}\n\n${body}\n\n---\n*Curated via ${PRODUCT_NAME}*\n`;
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

  const handleJumpToSection = (id) => {
    const el = scrollContainerRef.current?.querySelector(`#${CSS.escape(id)}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleBeautifyClick = async () => {
    if (!extracted?.markdown) return;
    setViewMode('formatted');
    if (formattedData?.isAiFormatted) return;
    setIsBeautifying(true);
    try {
      const aiRes = await formatArticleWithFreeLlm(
        {
          url: article.url,
          canonicalUrl: article.canonicalUrl,
          title: displayTitle,
          markdown: extracted.markdown,
        },
        settings
      );
      if (aiRes?.markdown) {
        setFormattedData(aiRes);
      } else {
        const ruleMd = formatRuleBasedMarkdown(extracted.markdown, displayTitle);
        setFormattedData({
          mode: 'free',
          isAiFormatted: false,
          markdown: ruleMd,
          headings: extractH2Headings(ruleMd),
        });
      }
    } finally {
      setIsBeautifying(false);
    }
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

  const handleStartListen = (rateOverride = speechRate) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const rawText = summary
      ? `${displayTitle}. ${summary.tldr || ''} ${(summary.bullets || []).join('. ')}`
      : `${displayTitle}. ${(activeMarkdown || excerptFallback || '').replace(/[#*_`>\[\]()]/g, ' ')}`;
    const cleanText = rawText.replace(/\s+/g, ' ').trim().slice(0, 12000);
    if (!cleanText) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = rateOverride;
    utterance.onend = () => setSpeechState('idle');
    utterance.onerror = () => setSpeechState('idle');
    window.speechSynthesis.speak(utterance);
    setSpeechState('playing');
  };

  const handleTogglePlayPause = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
    } else if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
    } else {
      handleStartListen();
    }
  };

  const handleSelectionCheck = () => {
    const sel = window.getSelection?.()?.toString().trim() || '';
    setSelectedQuote(sel.length >= 8 ? sel.slice(0, 400) : '');
  };

  const handleSaveHighlight = () => {
    if (!selectedQuote) return;
    onAddHighlight?.(
      {
        id: article.id || article.url,
        title: displayTitle,
        url: article.url,
        source: article.publisher || article.source || 'Article',
        publishedAt: article.publishedAt,
        timestamp: article.timestamp || Date.now(),
      },
      selectedQuote
    );
    window.getSelection?.()?.removeAllRanges();
    setSelectedQuote('');
  };

  const handleAskPage = async (questionText) => {
    const q = (questionText || qaQuestion).trim();
    if (!q) return;
    setQaQuestion(q);
    setQaLoading(true);
    try {
      const res = await answerQuestionFromText({
        question: q,
        title: displayTitle,
        text: activeMarkdown || excerptFallback || '',
        settings,
      });
      setQaAnswer(res);
    } finally {
      setQaLoading(false);
    }
  };

  const handleTogglePaperBreakdown = async () => {
    if (paperBreakdown) {
      setPaperBreakdown(null);
      return;
    }
    setBreakdownLoading(true);
    try {
      const res = await generatePaperBreakdown({
        paper: article,
        text: activeMarkdown || excerptFallback || '',
        settings,
      });
      setPaperBreakdown(res);
    } finally {
      setBreakdownLoading(false);
    }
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
          excerpt: activeMarkdown.slice(0, 3500) || excerptFallback,
        },
        settings
      );
      setSummary(res);
    } finally {
      setLoadingSummary(false);
    }
  };

  const metaParts = [
    displayPublisher,
    displayDate ? formatPublishedDate(displayDate, article.timestamp) : null,
    readingTimeMinutes ? `${readingTimeMinutes} min read` : null,
  ].filter(Boolean);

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

        {/* Sticky Non-Clipped Toolbar */}
        <header
          className="sticky top-0 z-20 px-4 sm:px-6 py-2.5 border-b backdrop-blur-md flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            {/* [ Formatted | Original | Raw .md ] Switcher */}
            <div
              className="inline-flex rounded-lg border p-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {[
                { id: 'formatted', label: 'Formatted', icon: Wand2 },
                { id: 'original', label: 'Original', icon: BookOpenText },
                { id: 'raw', label: 'Raw .md', icon: FileCode2 },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium cursor-pointer"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-primary-fg)',
                          }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    <Icon className="h-3 w-3" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <VerifiedFactBadge
              score={summary?.factScore ?? article.scores?.credibility}
              breakdown={
                summary?.factBreakdown ||
                'Source credibility & citation verification'
              }
              enabled={hallucinationEnabled}
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {hasConfiguredAiKey(settings) && !formattedData?.isAiFormatted && (
              <button
                type="button"
                onClick={handleBeautifyClick}
                disabled={isBeautifying || loading}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {isBeautifying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {isBeautifying ? 'Beautifying...' : 'Beautify Article'}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSummary}
              disabled={loadingSummary}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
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

            {isResearchPaperItem(article) && (
              <button
                type="button"
                onClick={handleTogglePaperBreakdown}
                disabled={breakdownLoading}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                style={
                  paperBreakdown
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent-primary)',
                        color: 'var(--text-primary)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }
                }
              >
                {breakdownLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                )}
                Paper Breakdown
              </button>
            )}

            {(() => {
              const repos = findGithubRepoUrls(
                `${article?.abstract || ''} ${article?.description || ''} ${activeMarkdown || ''}`
              );
              if (repos.length === 0) return null;
              return (
                <a
                  href={repos[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Open Repo &rarr;
                </a>
              );
            })()}

            <button
              type="button"
              onClick={() => setQaOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={
                qaOpen
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }
              }
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Ask this page
            </button>

            <button
              type="button"
              onClick={() => (speechState === 'idle' ? handleStartListen() : stopSpeech())}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={
                speechState !== 'idle'
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }
              }
              title="Read aloud ($0 browser speech)"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {speechState === 'idle' ? 'Listen' : 'Listening'}
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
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
              title="Download .md"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </button>

            {onToggleBookmark && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    id: article.id || article.url,
                    title: displayTitle,
                    url: article.url,
                    source: displayPublisher,
                    publishedAt: article.publishedAt,
                    timestamp: article.timestamp || Date.now(),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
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
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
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
          <article className="max-w-[70ch] mx-auto px-4 sm:px-6 py-8">
            {/* Collapsible Ask This Page Q&A */}
            {qaOpen && (
              <section className="mb-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <MessageSquareText className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                    Ask this page (strictly grounded)
                  </div>
                  {qaAnswer && (
                    <VerifiedFactBadge
                      score={100}
                      breakdown="Grounded strictly in extracted page text"
                      enabled
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(article?.isJobDescription
                    ? [
                        'Must-have skills',
                        'Role responsibilities',
                        'Location & experience details',
                      ]
                    : [
                        'Key takeaways',
                        'Technical stack & numbers',
                        'Limitations or caveats',
                      ]
                  ).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleAskPage(chip)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskPage(qaQuestion);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={qaQuestion}
                    onChange={(e) => setQaQuestion(e.target.value)}
                    placeholder="Ask a question about this article or job..."
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={qaLoading}
                    className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary-fg)',
                    }}
                  >
                    {qaLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Ask
                  </button>
                </form>

                {qaAnswer?.answer && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {qaAnswer.answer}
                  </div>
                )}
              </section>
            )}

            {paperBreakdown && (
              <section className="mb-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <Layers className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                    4-Part Paper Breakdown
                  </div>
                  <VerifiedFactBadge
                    score={100}
                    breakdown="Structured from paper abstract and text"
                    enabled
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Problem</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{paperBreakdown.problem}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Approach</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{paperBreakdown.approach}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Key Result</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{paperBreakdown.keyResult}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">Code / Resources</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed break-words">{paperBreakdown.resources}</p>
                  </div>
                </div>
              </section>
            )}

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

            {/* Clean Editorial Header Block */}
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
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                  {metaParts.join(' • ')}
                </span>
                {formattedData?.isAiFormatted && viewMode === 'formatted' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-[11px] font-medium text-violet-300">
                    <Sparkles className="h-3 w-3" />
                    AI Formatted
                  </span>
                )}
                {isBeautifying && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Beautifying with AI...
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-[var(--text-primary)]">
                {displayTitle}
              </h1>

              {displayByline && (
                <p className="text-xs text-[var(--text-secondary)]">
                  By {displayByline}
                </p>
              )}
            </header>

            {/* Auto Table of Contents (3+ ## headings) */}
            {viewMode !== 'raw' && tocHeadings.length >= 3 && (
              <nav
                aria-label="On This Page"
                className="mb-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <button
                  type="button"
                  onClick={() => setTocOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ListTree className="h-3.5 w-3.5" />
                    On This Page ({tocHeadings.length} sections)
                  </span>
                  {tocOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {tocOpen && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {tocHeadings.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => handleJumpToSection(h.id)}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-primary)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                      >
                        {h.text}
                      </button>
                    ))}
                  </div>
                )}
              </nav>
            )}

            {viewMode === 'raw' ? (
              <pre className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-4 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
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
                      <span>Extracting &amp; formatting editorial Markdown...</span>
                    </div>
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-full" />
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-11/12" />
                    <div className="h-4 bg-[var(--bg-surface-elevated)] rounded animate-pulse w-4/5" />
                    <div className="h-48 bg-[var(--bg-surface-elevated)] rounded-xl animate-pulse w-full" />
                  </div>
                ) : activeMarkdown ? (
                  <div
                    onMouseUp={handleSelectionCheck}
                    onTouchEnd={handleSelectionCheck}
                    className="space-y-4"
                  >
                    {savedHighlights.length > 0 && (
                      <div
                        className="rounded-xl border p-3.5 space-y-2"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent-primary)',
                        }}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                          <Highlighter className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                          Saved Highlights ({savedHighlights.length})
                        </div>
                        <ul className="space-y-1.5 text-xs text-[var(--text-primary)]">
                          {savedHighlights.map((q, idx) => (
                            <li key={idx} className="leading-relaxed">
                              &ldquo;{q}&rdquo;
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {activeMarkdown}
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
                      <p className="text-[16.5px] text-[var(--text-primary)]/90 leading-[1.78] border-t border-[var(--border-subtle)] pt-3">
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

        {/* Floating Highlight Tooltip */}
        {selectedQuote && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40">
            <button
              type="button"
              onClick={handleSaveHighlight}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold shadow-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Highlighter className="h-3.5 w-3.5" />
              Highlight Quote
            </button>
          </div>
        )}

        {/* Slim Floating Read-Aloud Audio Bar */}
        {speechState !== 'idle' && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlayPause}
                aria-label={speechState === 'playing' ? 'Pause audio' : 'Resume audio'}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                {speechState === 'playing' ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={stopSpeech}
                aria-label="Stop audio"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {speechState === 'paused' ? 'Paused' : 'Reading aloud'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {[1, 1.25, 1.5].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setSpeechRate(rate);
                    handleStartListen(rate);
                  }}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold tabular-nums border cursor-pointer"
                  style={
                    speechRate === rate
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent-primary)',
                          color: 'var(--text-primary)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
