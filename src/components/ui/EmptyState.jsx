export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-8 sm:p-10 text-center space-y-3">
      {Icon && (
        <div
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)]"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
        {description && (
          <p className="text-sm text-[var(--muted)] max-w-md mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[40px] inline-flex items-center justify-center rounded-[10px] px-4 py-2 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-primary-fg)',
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
