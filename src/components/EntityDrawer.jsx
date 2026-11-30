import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function EntityDrawer({
  isOpen,
  onClose,
  title,
  subtitle,
  badges,
  actions,
  kpis = [],
  tabs = [],
  activeTab,
  onSelectTab,
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs drawer-scroll-contain transition-opacity duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-Over Panel: 70% width (max-w-4xl) on desktop, 100% on mobile/tablet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full lg:w-[70vw] max-w-4xl bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col h-full animate-drawer-in"
      >
        {/* Standardized Crunchbase/Koyfin Entity Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-800 bg-zinc-950/95 shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-semibold text-zinc-100 truncate">
                  {title}
                </h2>
                {badges}
              </div>
              {subtitle && (
                <p className="text-xs text-zinc-400 leading-relaxed">{subtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {actions}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-lg p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800 transition-colors cursor-pointer"
                aria-label="Close drawer"
                title="Close (Esc)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Top 4-Tile KPI Strip */}
          {kpis.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-lg bg-zinc-900/90 border border-zinc-800/80 px-3 py-2 min-h-[54px]"
                >
                  <div className="text-[11px] text-zinc-400">{kpi.label}</div>
                  <div
                    className={`text-sm font-semibold tabular-nums mt-0.5 truncate ${
                      kpi.valueClass || 'text-zinc-100'
                    }`}
                  >
                    {kpi.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Predictable Sub-Tabs */}
          {tabs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
                        : 'bg-zinc-900/50 border-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5" />}
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto drawer-scroll-contain px-5 sm:px-6 py-5 space-y-5">
          {children}
        </div>
      </div>
    </div>
  );
}
