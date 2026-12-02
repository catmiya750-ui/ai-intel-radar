import { useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { COPY } from '../constants/copy';

export default function VerifiedFactBadge({
  score,
  breakdown = '',
  enabled = true,
}) {
  const [showTip, setShowTip] = useState(false);

  if (!enabled || typeof score !== 'number') return null;

  const isTrusted = score >= 90;
  const isPartial = score >= 70 && score < 90;

  const tooltipText = isTrusted
    ? `${COPY.factChecked} (${score}%) • ${breakdown || 'Numbers, entities & source matched'}`
    : isPartial
    ? `Partially ${COPY.factChecked.toLowerCase()} (${score}%) • ${breakdown}`
    : `Low Confidence (${score}%) • Raw source shown`;

  return (
    <div
      className="relative inline-flex items-center shrink-0"
      onMouseEnter={() => setShowTip(true)}
      onMouseLeave={() => setShowTip(false)}
    >
      {isTrusted ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowTip((prev) => !prev);
          }}
          className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 transition-colors cursor-pointer"
          aria-label={tooltipText}
          title={tooltipText}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
        </button>
      ) : isPartial ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowTip((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300 cursor-pointer"
          title={tooltipText}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          Check Source ({score}%)
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowTip((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 text-[10px] font-medium text-rose-300 cursor-pointer"
          title={tooltipText}
        >
          <AlertTriangle className="h-3 w-3" />
          Unverified — Raw Source Shown
        </button>
      )}

      {showTip && (
        <div className="absolute right-0 top-full mt-1.5 z-30 w-64 rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-2 text-[11px] text-zinc-200 shadow-xl pointer-events-none">
          {tooltipText}
        </div>
      )}
    </div>
  );
}
