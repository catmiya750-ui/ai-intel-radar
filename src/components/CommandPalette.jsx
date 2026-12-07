import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Newspaper,
  BookOpen,
  Briefcase,
  Highlighter,
  Settings,
  LayoutGrid,
  SunMoon,
  ArrowRight,
} from 'lucide-react';
import { NAV_TABS } from '../constants/navigation';
import { PRODUCT_NAME } from '../constants/branding';
import { flattenCachedJobs, loadJobsCacheV2 } from '../utils/jobsFetcher';

export default function CommandPalette({
  isOpen,
  onClose,
  settings,
  density,
  onToggleDensity,
  onToggleTheme,
  onSelectTab,
  onOpenSettings,
  discoveryArticles = [],
  researchPapers = [],
  bookmarks = [],
  onOpenArticle,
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

    const articleItems = (q ? discoveryArticles : discoveryArticles.slice(0, 3))
      .filter(
        (a) =>
          !q ||
          a.title?.toLowerCase().includes(q) ||
          a.publisher?.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((a) => ({
        id: `art-${a.id || a.url}`,
        group: 'Articles & News',
        label: a.title,
        meta: a.publisher || a.discoverySource || 'News',
        icon: Newspaper,
        run: () => onOpenArticle?.(a),
      }));

    const paperItems = (q ? researchPapers : researchPapers.slice(0, 3))
      .filter(
        (p) =>
          !q ||
          p.title?.toLowerCase().includes(q) ||
          p.abstract?.toLowerCase().includes(q) ||
          p.authors?.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((p) => ({
        id: `paper-${p.id || p.url}`,
        group: 'Research Papers',
        label: p.title,
        meta: `${p.source || 'arXiv'} · ${p.authors || ''}`.trim(),
        icon: BookOpen,
        run: () => onOpenArticle?.({ ...p, isResearchPaper: true }),
      }));

    const liveJobs = flattenCachedJobs(loadJobsCacheV2());
    const jobItems = (q ? liveJobs : liveJobs.slice(0, 3))
      .filter(
        (j) =>
          !q ||
          j.title?.toLowerCase().includes(q) ||
          j.companyName?.toLowerCase().includes(q) ||
          j.city?.toLowerCase().includes(q) ||
          j.location?.toLowerCase().includes(q) ||
          j.workMode?.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((j) => ({
        id: `job-${j.id}`,
        group: 'Live Jobs',
        label: `${j.companyName} — ${j.title}`,
        meta: `${j.city || j.location || 'Remote'} · ${j.workMode || ''} · Read JD`,
        icon: Briefcase,
        run: () => {
          const richBody = (j.fullDescription || j.description || '').trim();
          onOpenArticle?.({
            id: j.id,
            title: `${j.companyName} — ${j.title}`,
            url: j.applyUrl,
            publisher: j.companyName,
            source: j.companyName,
            sourceType: 'Primary Source',
            publishedAt: j.updatedAt,
            description: j.descriptionSnippet || richBody.slice(0, 220),
            markdown: richBody
              ? `# ${j.title}\n\n**Company:** ${j.companyName}  \n**Location:** ${j.location} (${j.workMode})  \n**Experience:** ${j.experienceRequired}\n\n---\n\n${richBody}`
              : undefined,
            isJobDescription: true,
          });
        },
      }));

    const bookmarkHits = bookmarks
      .filter(
        (b) =>
          !q ||
          b.title?.toLowerCase().includes(q) ||
          (b.highlights || []).some((h) => h.toLowerCase().includes(q))
      )
      .slice(0, 4)
      .map((b) => ({
        id: `bm-${b.url}`,
        group: 'Saved Highlights & Quick Actions',
        label: b.highlights?.[0] ? `"${b.highlights[0]}"` : b.title,
        meta: `Saved · ${b.title}`,
        icon: Highlighter,
        run: () =>
          onOpenArticle?.({
            id: b.id || b.url,
            title: b.title,
            url: b.url,
            publisher: b.source,
            publishedAt: b.publishedAt,
          }),
      }));

    const quickActions = [
      ...NAV_TABS.map((t) => ({
        id: `tab-${t.id}`,
        group: 'Saved Highlights & Quick Actions',
        label: `Go to ${t.label}`,
        meta: t.description,
        icon: t.icon,
        run: () => onSelectTab(t.id),
      })),
      ...(onToggleTheme
        ? [
            {
              id: 'action-theme',
              group: 'Saved Highlights & Quick Actions',
              label: 'Toggle Dark / Light Theme',
              meta: `Current: ${settings?.uiPreferences?.theme || 'linear-zinc'}`,
              icon: SunMoon,
              run: () => onToggleTheme(),
            },
          ]
        : []),
      {
        id: 'action-density',
        group: 'Saved Highlights & Quick Actions',
        label: `Switch to ${density === 'compact' ? 'Cards' : 'Compact'} View`,
        meta: `Currently using ${density} layout`,
        icon: LayoutGrid,
        run: () => onToggleDensity(density === 'compact' ? 'cards' : 'compact'),
      },
      {
        id: 'action-settings',
        group: 'Saved Highlights & Quick Actions',
        label: 'Open Settings',
        meta: 'Configure AI providers, RSS feeds & themes',
        icon: Settings,
        run: () => onOpenSettings(),
      },
    ].filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
    );

    return [
      { title: 'Articles & News', items: articleItems },
      { title: 'Research Papers', items: paperItems },
      { title: 'Live Jobs', items: jobItems },
      {
        title: 'Saved Highlights & Quick Actions',
        items: [...bookmarkHits, ...quickActions].slice(0, 8),
      },
    ].filter((sec) => sec.items.length > 0);
  }, [
    query,
    settings,
    density,
    discoveryArticles,
    researchPapers,
    bookmarks,
    onSelectTab,
    onOpenSettings,
    onToggleDensity,
    onToggleTheme,
    onOpenArticle,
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
