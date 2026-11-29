import { Inbox, RefreshCw } from 'lucide-react';

export default function EmptyStateCard({
  icon: Icon = Inbox,
  title = 'No items found',
  description = 'Try adjusting your filters or refreshing the feed.',
  onRetry,
  retryLabel = 'Retry',
  isRetrying = false,
}) {
  return (
    <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-8 text-center space-y-3">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-800/80 border border-zinc-700/70 text-zinc-400">
        <Icon className="h-4 w-4" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-zinc-200">{title}</h3>
        <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
          {isRetrying ? 'Retrying...' : retryLabel}
        </button>
      )}
    </div>
  );
}
