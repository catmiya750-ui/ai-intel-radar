import { PRIMARY_NAV_TABS } from '../constants/navigation';

export default function MobileNav({ activeTab, onSelectTab }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 94%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="grid grid-cols-6">
        {PRIMARY_NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="min-h-[48px] py-1.5 px-0.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors"
              style={{
                color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
