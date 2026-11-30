import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import VerifiedFactBadge from './VerifiedFactBadge';

export default function EasySummaryBox({
  summary,
  originalText,
  hallucinationEnabled = true,
  onClose,
}) {
  const [viewMode, setViewMode] = useState('simple'); // 'simple' | 'original'

  if (!summary) return null;

  return (
    <div className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-300">
          <Sparkles className="h-3 w-3" />
          Easy Summary ({summary.mode === 'free' ? 'Local' : summary.mode})
        </span>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md bg-zinc-950 border border-zinc-800 p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setViewMode('simple')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                viewMode === 'simple'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => setViewMode('original')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                viewMode === 'original'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Original
            </button>
          </div>

          <VerifiedFactBadge
            score={summary.factScore}
            breakdown={summary.factBreakdown}
            enabled={hallucinationEnabled}
          />

          <button
            type="button"
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-200 p-0.5 cursor-pointer"
            aria-label="Hide Easy Summary"
            title="Hide"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {viewMode === 'original' ? (
        <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
          {originalText || 'Original text not available.'}
        </p>
      ) : (
        <div className="space-y-2">
          <div>
            <span className="text-[11px] text-zinc-400">What they&apos;re saying: </span>
            <span className="font-semibold text-zinc-100 leading-relaxed">
              {summary.simpleTakeaway}
            </span>
          </div>

          {Array.isArray(summary.keyPoints) && summary.keyPoints.length > 0 && (
            <ul className="space-y-1 text-zinc-300 list-disc list-inside">
              {summary.keyPoints.map((pt, i) => (
                <li key={i} className="leading-snug">
                  {pt}
                </li>
              ))}
            </ul>
          )}

          {summary.whyItMatters && (
            <div className="pt-1 border-t border-zinc-800/80 text-[11px] text-zinc-400">
              <strong className="text-emerald-300 font-medium">Why it matters:</strong>{' '}
              {summary.whyItMatters}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
