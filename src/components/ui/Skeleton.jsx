export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true" aria-label="Loading cards">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3 animate-pulse"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-3 w-24 rounded bg-[var(--bg-surface-elevated)]" />
            <div className="h-4 w-16 rounded-full bg-[var(--bg-surface-elevated)]" />
          </div>
          <div className="h-4 w-5/6 rounded bg-[var(--bg-surface-elevated)]" />
          <div className="h-3 w-2/3 rounded bg-[var(--bg-surface-elevated)]" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading list">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 flex items-center justify-between gap-4 animate-pulse"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-3/4 rounded bg-[var(--bg-surface-elevated)]" />
            <div className="h-3 w-1/3 rounded bg-[var(--bg-surface-elevated)]" />
          </div>
          <div className="h-8 w-20 rounded-[10px] bg-[var(--bg-surface-elevated)] shrink-0" />
        </div>
      ))}
    </div>
  );
}
