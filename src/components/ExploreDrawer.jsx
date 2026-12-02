import { useEffect, useState } from 'react';
import { X, Compass, Radar, Cpu, BookOpen, Bookmark } from 'lucide-react';
import { COPY } from '../constants/copy';
import DiscoveryTab from './DiscoveryTab';
import DailyRadarTab from './DailyRadarTab';
import ResearchPapersTab from './ResearchPapersTab';
import AiLabsTab from './AiLabsTab';
import PlaceholderViews from './PlaceholderViews';

const EXPLORE_VIEWS = [
  { id: 'discovery', label: COPY.exploreNews, icon: Compass },
  { id: 'daily-radar', label: 'Weekly & Daily Brief', icon: Radar },
  { id: 'research-papers', label: 'Research Papers', icon: BookOpen },
  { id: 'ai-labs', label: 'AI Labs', icon: Cpu },
  { id: 'saved-bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export default function ExploreDrawer({
  isOpen,
  onClose,
  intelData,
  discoveryArticles,
  discoveryCheckpoints,
  isSyncingDiscovery,
  isLoadingDiscovery,
  onSyncDiscovery,
  settings,
  xRuntime,
  density,
  onChangeDensity,
  selectedLab,
  onSelectLab,
  radarReport,
  isGeneratingRadar,
  analysisError,
  onGenerateRadar,
  searchQuery,
  bookmarks,
  bookmarkedUrls,
  onToggleBookmark,
  onOpenArticle,
  onOpenSettings,
  isRefreshing,
}) {
  const [view, setView] = useState('discovery');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Explore News and Papers"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs drawer-scroll-contain"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className="relative z-10 w-full lg:w-[86vw] max-w-6xl border-l shadow-2xl flex flex-col h-full animate-drawer-in"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <header className="px-4 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {EXPLORE_VIEWS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          borderColor: 'var(--accent-primary)',
                          color: 'var(--accent-primary-fg)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close Explore"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto drawer-scroll-contain p-4 sm:p-6">
          {view === 'discovery' && (
            <DiscoveryTab
              articles={discoveryArticles}
              checkpoints={discoveryCheckpoints}
              isSyncing={isSyncingDiscovery}
              isInitialLoading={isLoadingDiscovery}
              onSyncNow={onSyncDiscovery}
              settings={settings}
              density={density}
              onChangeDensity={onChangeDensity}
              searchQuery={searchQuery}
              bookmarkedUrls={bookmarkedUrls}
              onToggleBookmark={onToggleBookmark}
              onOpenArticle={onOpenArticle}
              onOpenSettings={onOpenSettings}
            />
          )}

          {view === 'daily-radar' && (
            <DailyRadarTab
              intelData={intelData}
              discoveryArticles={discoveryArticles}
              settings={settings}
              report={radarReport}
              isGenerating={isGeneratingRadar}
              analysisError={analysisError}
              onGenerateRadar={onGenerateRadar}
              onOpenSettings={onOpenSettings}
              onOpenArticle={onOpenArticle}
              searchQuery={searchQuery}
            />
          )}

          {view === 'research-papers' && (
            <ResearchPapersTab
              papers={intelData.researchPapers}
              isLoading={isRefreshing}
              density={density}
              onChangeDensity={onChangeDensity}
              settings={settings}
              hallucinationEnabled={settings?.hallucinationOptimizer?.enabled !== false}
              searchQuery={searchQuery}
              bookmarkedUrls={bookmarkedUrls}
              onToggleBookmark={onToggleBookmark}
            />
          )}

          {view === 'ai-labs' && (
            <AiLabsTab
              items={intelData.aiLabs}
              isLoading={isRefreshing}
              searchQuery={searchQuery}
              settings={settings}
              xRuntime={xRuntime}
              density={density}
              onChangeDensity={onChangeDensity}
              selectedLab={selectedLab}
              onSelectLab={onSelectLab}
              bookmarkedUrls={bookmarkedUrls}
              onToggleBookmark={onToggleBookmark}
              onOpenSettings={onOpenSettings}
            />
          )}

          {view === 'saved-bookmarks' && (
            <PlaceholderViews
              activeTab="saved-bookmarks"
              settings={settings}
              intelData={intelData}
              bookmarks={bookmarks}
              onToggleBookmark={onToggleBookmark}
              searchQuery={searchQuery}
              onOpenSettings={onOpenSettings}
            />
          )}
        </div>
      </div>
    </div>
  );
}
