import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  X,
  Sparkles,
  Copy,
  Check,
  Download,
  Volume2,
  Square,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  generateIntelligenceBrief,
  loadCachedBrief,
} from '../services/briefingGenerator';
import VerifiedFactBadge from './VerifiedFactBadge';

export default function BriefingModal({
  isOpen,
  onClose,
  articles = [],
  papers = [],
  jobs = [],
  watchlist = [],
  settings = {},
}) {
  const [period, setPeriod] = useState('today');
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      return;
    }
    const cached = loadCachedBrief(period);
    if (cached) {
      setBrief(cached);
      return;
    }
    let cancelled = false;
    setLoading(true);
    generateIntelligenceBrief({
      articles,
      papers,
      jobs,
      watchlist,
      period,
      settings,
    })
      .then((res) => {
        if (!cancelled) setBrief(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, period, articles, papers, jobs, watchlist, settings]);

  useEffect(() => () => stopSpeech(), []);

  if (!isOpen) return null;

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      const res = await generateIntelligenceBrief({
        articles,
        papers,
        jobs,
        watchlist,
        period,
        settings,
      });
      setBrief(res);
    } finally {
      setLoading(false);
    }
  };

  const handleListen = () => {
    if (speaking) {
      stopSpeech();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !brief?.markdown) {
      return;
    }
    const plain = brief.markdown.replace(/[#*_`>\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(plain.slice(0, 12000));
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utt);
    setSpeaking(true);
  };

  const handleCopy = async () => {
    if (!brief?.markdown) return;
    try {
      await navigator.clipboard.writeText(brief.markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!brief?.markdown) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([brief.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nous-brief-${todayStr}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          stopSpeech();
          onClose?.();
        }}
      />
      <div
        role="dialog"
        aria-label="Daily Intelligence Briefing"
        className="relative z-10 w-full max-w-3xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Intelligence Briefing
                </h2>
                {brief && (
                  <VerifiedFactBadge
                    score={brief.factScore}
                    breakdown="Compiled strictly from local cached feeds"
                    enabled
                  />
                )}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Top stories, watchlist matches, papers &amp; &lt;24h live jobs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 text-xs">
              {[
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'Past 7 Days' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className="rounded-lg px-2.5 py-1 font-medium cursor-pointer"
                  style={
                    period === opt.id
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-primary-fg)',
                        }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onClose?.();
              }}
              aria-label="Close briefing modal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-5 prose prose-invert prose-sm max-w-none">
          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Compiling your briefing...
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent-primary)' }}
                    className="underline"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {brief?.markdown || ''}
            </ReactMarkdown>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={loading}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Regenerate
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleListen}
              disabled={loading || !brief?.markdown}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
            >
              {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {speaking ? 'Stop' : 'Listen'}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={loading || !brief?.markdown}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy .md'}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={loading || !brief?.markdown}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Download .md
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
