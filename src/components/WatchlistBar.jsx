import { useState } from 'react';
import { Eye, Plus, X, Filter } from 'lucide-react';
import { TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';

export default function WatchlistBar({
  watchlist = [],
  onAddTag,
  onRemoveTag,
  showFilterToggle = false,
  watchlistOnly = false,
  onToggleWatchlistOnly,
}) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onAddTag?.(clean);
    setDraft('');
  };

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] shrink-0">
          <Eye className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
          Watchlist
          <InfoTooltip text={TOOLTIPS.watchlist} />
        </span>

        {watchlist.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            {tag}
            <button
              type="button"
              onClick={() => onRemoveTag?.(tag)}
              aria-label={`Remove ${tag} from watchlist`}
              className="hover:opacity-75 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}

        <form onSubmit={handleSubmit} className="inline-flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Track company or topic..."
            aria-label="Add watchlist tag"
            className="w-40 sm:w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
          />
          <button
            type="submit"
            aria-label="Add to watchlist"
            className="min-h-[32px] inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </form>
      </div>

      {showFilterToggle && (
        <button
          type="button"
          onClick={() => onToggleWatchlistOnly?.(!watchlistOnly)}
          disabled={watchlist.length === 0 && !watchlistOnly}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
          style={
            watchlistOnly
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }
              : {
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }
          }
        >
          <Filter className="h-3.5 w-3.5" />
          Watchlist Only
        </button>
      )}
    </div>
  );
}
