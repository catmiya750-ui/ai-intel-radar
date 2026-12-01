import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Cpu,
  Rocket,
  Users,
  Settings,
  LayoutGrid,
  ArrowRight,
} from 'lucide-react';
import { NAV_TABS } from '../constants/navigation';
import { AI_LABS_DIRECTORY } from '../constants/aiLabsDirectory';
import { STARTUPS_DIRECTORY } from '../constants/startupsDirectory';
import { PRODUCT_NAME } from '../constants/branding';

export default function CommandPalette({
  isOpen,
  onClose,
  settings,
  density,
  onToggleDensity,
  onSelectTab,
  onOpenSettings,
  onOpenLabDrawer,
  onOpenStartupDrawer,
  onJumpToLeader,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [isOpen]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();

    const tabActions = [
      ...NAV_TABS.map((t) => ({
        id: `tab-${t.id}`,
        group: 'Tabs & Actions',
        label: t.label,
        meta: t.description,
        icon: t.icon,
        run: () => onSelectTab(t.id),
      })),
      {
        id: 'action-settings',
        group: 'Tabs & Actions',
        label: 'Open Settings',
        meta: 'Configure AI providers, X keys, RSS feeds & custom lists',
        icon: Settings,
        run: () => onOpenSettings(),
      },
      {
        id: 'action-density',
        group: 'Tabs & Actions',
        label: `Switch to ${density === 'compact' ? 'Cards' : 'Compact'} View`,
        meta: `Currently using ${density} layout`,
        icon: LayoutGrid,
        run: () => onToggleDensity(density === 'compact' ? 'cards' : 'compact'),
      },
    ].filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
    );

    const allLabs = [...AI_LABS_DIRECTORY, ...(settings?.customLabs || [])];
    const labItems = allLabs
      .filter(
        (lab) =>
          !q ||
          lab.name.toLowerCase().includes(q) ||
          lab.country.toLowerCase().includes(q) ||
          lab.matchKeywords?.some((k) => k.toLowerCase().includes(q))
      )
      .slice(0, 6)
      .map((lab) => ({
        id: `lab-${lab.id}`,
        group: 'AI Labs',
        label: lab.name,
        meta: `${lab.country} · ${lab.focus}`,
        icon: Cpu,
        run: () => onOpenLabDrawer(lab),
      }));

    const allStartups = [...STARTUPS_DIRECTORY, ...(settings?.customStartups || [])];
    const startupItems = allStartups
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.country.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((s) => ({
        id: `startup-${s.id}`,
        group: 'Startups',
        label: `${s.flag} ${s.name}`,
        meta: `${s.city} · ${s.sector} · ${s.funding.totalRaised}`,
        icon: Rocket,
        run: () => onOpenStartupDrawer(s),
      }));

    const accounts =
      settings?.xProviders?.accounts || settings?.xProviders?.handles || [];
    const leaderItems = accounts
      .filter(
        (a) =>
          !q ||
          a.name?.toLowerCase().includes(q) ||
          a.handle.toLowerCase().includes(q) ||
          a.role?.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((a) => ({
        id: `leader-${a.handle}`,
        group: 'AI Leaders (50 X Accounts)',
        label: `${a.name || a.handle} (${a.handle})`,
        meta: a.role || a.category,
        icon: Users,
        run: () => onJumpToLeader(a),
      }));

    return [
      { title: 'Tabs & Actions', items: tabActions },
      { title: 'AI Labs', items: labItems },
      { title: 'Startups', items: startupItems },
      { title: 'AI Leaders (50 X Accounts)', items: leaderItems },
    ].filter((sec) => sec.items.length > 0);
  }, [
    query,
    settings,
    density,
    onSelectTab,
    onOpenSettings,
    onToggleDensity,
    onOpenLabDrawer,
    onOpenStartupDrawer,
    onJumpToLeader,
  ]);

  const flatItems = useMemo(
    () => sections.flatMap((s) => s.items),
    [sections]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target) {
        target.run();
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  let runningIndex = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onKeyDown={handleKeyDown}
        className="relative z-10 w-full max-w-2xl rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden animate-palette-in"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${PRODUCT_NAME} articles, labs, jobs, or commands...`}
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-block rounded bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
            ESC
          </kbd>
        </div>

        {/* Grouped Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {sections.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No matching tabs, labs, startups, or AI leaders.
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.title} className="space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {section.title}
                </div>
                {section.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isHighlighted = idx === activeIndex;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-300 hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="h-4 w-4 text-zinc-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">
                            {item.label}
                          </div>
                          {item.meta && (
                            <div className="text-[11px] text-zinc-500 truncate">
                              {item.meta}
                            </div>
                          )}
                        </div>
                      </div>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isHighlighted ? 'text-zinc-200' : 'text-zinc-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
