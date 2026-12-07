import { Settings, X, Sparkles, Compass } from 'lucide-react';
import { PRIMARY_NAV_TABS } from '../constants/navigation';
import { AI_PROVIDERS } from '../constants/settings';
import { PRODUCT_NAME, PRODUCT_SUBTITLE } from '../constants/branding';
import BrandLogo from './BrandLogo';

export default function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  aiProvider,
  onOpenSettings,
  onOpenExplore,
  onOpenShortcuts,
}) {
  const activeProviderMeta =
    AI_PROVIDERS.find((p) => p.id === aiProvider) || AI_PROVIDERS[0];

  const navContent = (
    <div
      className="flex h-full flex-col border-r"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[var(--border-subtle)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size={32} />
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
              {PRODUCT_NAME}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] truncate">
              {PRODUCT_SUBTITLE}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary 4-Tab Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Workspace
        </div>
        {PRIMARY_NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                onCloseMobile();
              }}
              className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer border"
              style={
                isActive
                  ? {
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: 'transparent',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Icon
                className="h-4 w-4 shrink-0 transition-colors"
                style={{
                  color: isActive ? 'var(--accent-primary)' : 'var(--text-muted)',
                }}
              />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}

        {/* Secondary Explore News & Papers */}
        <div className="pt-4 mt-4 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              onOpenExplore?.();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Compass className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span className="truncate">AI Labs &amp; More</span>
          </button>
        </div>
      </nav>

      {/* Active AI Mode Footer Card */}
      <div className="p-3 border-t border-[var(--border-subtle)] shrink-0">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-secondary)' }} />
              AI Engine
            </span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {activeProviderMeta.badge}
            </span>
          </div>
          <p className="text-xs font-medium text-[var(--text-primary)] truncate mb-2.5">
            {activeProviderMeta.name}
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            Settings &amp; Sources
          </button>
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                onOpenShortcuts();
                onCloseMobile();
              }}
              className="mt-1.5 w-full text-center text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] py-1 cursor-pointer"
            >
              Keyboard Shortcuts (?)
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
