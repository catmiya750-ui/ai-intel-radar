import { Menu, Search, RefreshCw, Settings, X, Command } from 'lucide-react';

export default function TopBar({
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  onOpenCommandPalette,
  onRefresh,
  isRefreshing,
  freshnessLine,
  sourceHealth,
  onOpenSettings,
}) {
  return (
    <header
      className="sticky top-0 z-30 h-16 backdrop-blur-md border-b px-4 sm:px-6 flex items-center justify-between gap-3"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Mobile Menu Trigger + Global Search + Command Palette Jump */}
      <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-2xl">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter current view..."
            className="w-full rounded-lg bg-zinc-900 border border-zinc-800 pl-9 pr-9 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer shrink-0"
          title="Open Command Palette (Ctrl+K / Cmd+K)"
        >
          <Command className="h-3.5 w-3.5 text-zinc-500" />
          <span>Search / Jump…</span>
          <kbd className="rounded bg-zinc-950 border border-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Calm Freshness Line + Source Health Pill + Refresh + Settings */}
      <div className="flex items-center gap-2.5 shrink-0">
        {sourceHealth && sourceHealth.total > 0 && (
          <button
            type="button"
            onClick={onOpenSettings}
            title="Open Source Health logs in Settings"
            className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: sourceHealth.hasIssues ? 'var(--warn)' : 'var(--good)',
              }}
            />
            <span>
              {sourceHealth.active}/{sourceHealth.total} sources active
            </span>
          </button>
        )}
        {freshnessLine && (
          <span className="hidden xl:inline-block text-xs text-zinc-500">
            {freshnessLine}
          </span>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-zinc-400 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          <span className="hidden sm:inline">
            {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-fg)',
          }}
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
}
