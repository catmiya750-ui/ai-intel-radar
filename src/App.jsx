import { useCallback, useEffect, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import SettingsModal from './components/SettingsModal';
import CommandPalette from './components/CommandPalette';
import PlaceholderViews from './components/PlaceholderViews';
import DailyRadarTab from './components/DailyRadarTab';
import AiLabsTab from './components/AiLabsTab';
import ResearchPapersTab from './components/ResearchPapersTab';
import FoundersSocialsTab from './components/FoundersSocialsTab';
import LayoffsHiringTab from './components/LayoffsHiringTab';
import StartupsTab from './components/StartupsTab';
import DiscoveryTab from './components/DiscoveryTab';
import ArticleReaderView from './components/ArticleReaderView';
import ErrorBoundary from './components/ErrorBoundary';
import { getAllArticles, getAllSyncCheckpoints } from './services/articlesDB';
import { runDiscoverySync } from './services/articleSyncManager';
import { loadSettings, saveSettings } from './utils/settingsStorage';
import { applyThemeToDocument } from './constants/themes';
import {
  fetchAllIntelData,
  loadBookmarks,
  loadCachedIntel,
  saveBookmarks,
} from './utils/dataFetcher';
import {
  generateRadarReport,
  loadCachedRadarReport,
  runLocalAnalysis,
} from './utils/aiAnalyzer';
import {
  fetchHiringRadarData,
  generateMonthlyMarketReport,
  loadCachedHiringRadar,
  loadCachedMonthlyReport,
  loadWeeklySnapshots,
} from './utils/hiringRadar';
import {
  fetchXTweetsWithFailover,
  FIVE_HOURS_MS,
  getNextRefreshCountdown,
  loadXRuntime,
  resetProviderUsage,
} from './utils/xProviderManager';

const UI_PREFS_KEY = 'ai_tech_intel_ui_prefs_v1';

const EMPTY_INTEL = {
  aiLabs: [],
  researchPapers: [],
  builderSocials: [],
  lastUpdated: null,
  errors: [],
};

function loadUiPreferences() {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return { density: 'cards' };
    const parsed = JSON.parse(raw);
    return {
      density: parsed?.density === 'compact' ? 'compact' : 'cards',
    };
  } catch {
    return { density: 'cards' };
  }
}

function getInitialHiringData() {
  const cached = loadCachedHiringRadar();
  if (cached) return cached;
  return {
    companyBoards: [],
    leaderboard: [],
    totalOpenRoles: 0,
    hnHiring: { threadTitle: '', threadUrl: '', skills: [], totalComments: 0 },
    layoffArticles: [],
    snapshots: loadWeeklySnapshots(),
    lastUpdated: null,
  };
}

function formatFreshnessLine(isoString, xLastFetchedAt) {
  let updatedPart = 'Not synced yet';
  if (isoString) {
    const diffMs = Math.max(0, Date.now() - Date.parse(isoString));
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) updatedPart = 'Updated just now';
    else if (mins < 60) updatedPart = `Updated ${mins}m ago`;
    else updatedPart = `Updated ${Math.floor(mins / 60)}h ago`;
  }
  const xCountdown = getNextRefreshCountdown(xLastFetchedAt);
  const xPart = xCountdown.ready
    ? 'X sync ready'
    : `Next X sync in ${xCountdown.text.replace('Next refresh in ', '')}`;
  return `${updatedPart} • ${xPart}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('daily-radar');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [settings, setSettings] = useState(() => loadSettings());
  const [uiPreferences, setUiPreferences] = useState(() => loadUiPreferences());
  const [intelData, setIntelData] = useState(() => loadCachedIntel() || EMPTY_INTEL);
  const [hiringData, setHiringData] = useState(() => getInitialHiringData());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bookmarks, setBookmarks] = useState(() => loadBookmarks());

  const [selectedLab, setSelectedLab] = useState(null);
  const [selectedStartup, setSelectedStartup] = useState(null);

  const [radarReport, setRadarReport] = useState(() => {
    const cachedReport = loadCachedRadarReport();
    if (cachedReport) return cachedReport;
    const cachedIntel = loadCachedIntel() || EMPTY_INTEL;
    return runLocalAnalysis(cachedIntel, loadSettings());
  });
  const [isGeneratingRadar, setIsGeneratingRadar] = useState(false);
  const [analysisError, setAnalysisError] = useState('');

  const [monthlyReport, setMonthlyReport] = useState(() => loadCachedMonthlyReport());
  const [isGeneratingMonthly, setIsGeneratingMonthly] = useState(false);
  const [monthlyReportError, setMonthlyReportError] = useState('');

  const [xRuntime, setXRuntime] = useState(() => loadXRuntime());
  const [isRefreshingX, setIsRefreshingX] = useState(false);

  const [discoveryArticles, setDiscoveryArticles] = useState([]);
  const [discoveryCheckpoints, setDiscoveryCheckpoints] = useState({});
  const [isSyncingDiscovery, setIsSyncingDiscovery] = useState(false);
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(true);
  const [activeReaderArticle, setActiveReaderArticle] = useState(null);

  useEffect(() => {
    saveSettings(settings);
    applyThemeToDocument(settings?.uiPreferences?.theme);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(UI_PREFS_KEY, JSON.stringify(uiPreferences));
    } catch {
      // Ignore storage errors
    }
  }, [uiPreferences]);

  useEffect(() => {
    saveBookmarks(bookmarks);
  }, [bookmarks]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const triggerDiscoverySync = useCallback(
    async (forceAllOrIds = false) => {
      setIsSyncingDiscovery(true);
      try {
        const isIds = Array.isArray(forceAllOrIds);
        const res = await runDiscoverySync({
          discoverySettings: settings.discovery,
          forceAll: forceAllOrIds === true,
          sourceIds: isIds ? forceAllOrIds : null,
          onProgress: (sourceId, cp) => {
            setDiscoveryCheckpoints((prev) => ({ ...prev, [sourceId]: cp }));
          },
        });
        if (!res?.skipped && Array.isArray(res?.articles)) {
          setDiscoveryArticles(res.articles);
          if (res.checkpoints) setDiscoveryCheckpoints(res.checkpoints);
        }
      } finally {
        setIsSyncingDiscovery(false);
      }
    },
    [settings.discovery]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cachedArticles, cachedCheckpoints] = await Promise.all([
          getAllArticles(),
          getAllSyncCheckpoints(),
        ]);
        if (!cancelled) {
          setDiscoveryArticles(cachedArticles);
          setDiscoveryCheckpoints(cachedCheckpoints);
          setIsLoadingDiscovery(false);
        }
        await triggerDiscoverySync(false);
      } catch {
        if (!cancelled) setIsLoadingDiscovery(false);
      }
    })();

    const timer = setInterval(() => {
      triggerDiscoverySync(false);
    }, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [triggerDiscoverySync]);

  const refreshAllData = useCallback(
    async (feedsOverride, slugsOverride) => {
      setIsRefreshing(true);
      try {
        const [freshIntel, freshHiring] = await Promise.all([
          fetchAllIntelData(feedsOverride || settings.rssFeeds),
          fetchHiringRadarData(
            slugsOverride || settings.companySlugs,
            feedsOverride || settings.rssFeeds
          ),
        ]);
        setIntelData(freshIntel);
        setHiringData(freshHiring);
        if (settings.aiProvider === 'free') {
          setRadarReport(runLocalAnalysis(freshIntel, settings));
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [settings]
  );

  // Instant load from cache; auto-fetch on first visit when cache is empty
  useEffect(() => {
    const cachedIntel = loadCachedIntel();
    const cachedHiring = loadCachedHiringRadar();
    if (!cachedIntel || !cachedHiring) {
      refreshAllData(settings.rssFeeds, settings.companySlugs);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 5-hour auto-refresh scheduler for Dual X-API Provider Manager
  const runXRefresh = useCallback(
    async (force = false) => {
      setIsRefreshingX(true);
      try {
        const res = await fetchXTweetsWithFailover(settings.xProviders, { force });
        setXRuntime(res.runtime);
      } finally {
        setIsRefreshingX(false);
      }
    },
    [settings.xProviders]
  );

  useEffect(() => {
    const countdown = getNextRefreshCountdown(xRuntime?.lastFetchedAt);
    if (countdown.ready) {
      runXRefresh(false);
    }
    const interval = setInterval(() => {
      const latest = loadXRuntime();
      if (getNextRefreshCountdown(latest.lastFetchedAt).ready) {
        runXRefresh(false);
      }
    }, Math.min(FIVE_HOURS_MS, 15 * 60 * 1000));
    return () => clearInterval(interval);
  }, [runXRefresh, xRuntime?.lastFetchedAt]);

  const handleResetXUsage = (providerId) => {
    const updated = resetProviderUsage(providerId);
    setXRuntime(updated);
  };

  const handleGenerateFreshRadar = async () => {
    setIsGeneratingRadar(true);
    setAnalysisError('');
    try {
      const report = await generateRadarReport(intelData, settings);
      setRadarReport(report);
    } catch (err) {
      setAnalysisError(err.message || 'Failed to generate Career Radar report.');
    } finally {
      setIsGeneratingRadar(false);
    }
  };

  const handleGenerateMonthlyReport = async () => {
    setIsGeneratingMonthly(true);
    setMonthlyReportError('');
    try {
      const report = await generateMonthlyMarketReport(hiringData, settings);
      setMonthlyReport(report);
    } catch (err) {
      setMonthlyReportError(err.message || 'Failed to generate Monthly Report.');
    } finally {
      setIsGeneratingMonthly(false);
    }
  };

  const bookmarkedUrls = useMemo(
    () => new Set(bookmarks.map((b) => b.url)),
    [bookmarks]
  );

  const handleToggleBookmark = (item) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.url === item.url);
      if (exists) {
        return prev.filter((b) => b.url !== item.url);
      }
      return [
        {
          id: item.id,
          title: item.title,
          url: item.url,
          source: item.source,
          publishedAt: item.publishedAt,
          timestamp: item.timestamp,
        },
        ...prev,
      ];
    });
  };

  const setDensity = (nextDensity) =>
    setUiPreferences((prev) => ({ ...prev, density: nextDensity }));

  const freshnessLine = formatFreshnessLine(
    intelData.lastUpdated || hiringData.lastUpdated,
    xRuntime?.lastFetchedAt
  );

  const renderActiveView = () => {
    if (activeTab === 'daily-radar') {
      return (
        <DailyRadarTab
          intelData={intelData}
          discoveryArticles={discoveryArticles}
          settings={settings}
          report={radarReport}
          isGenerating={isGeneratingRadar}
          analysisError={analysisError}
          onGenerateRadar={handleGenerateFreshRadar}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenArticle={(article) => setActiveReaderArticle(article)}
          searchQuery={searchQuery}
        />
      );
    }

    if (activeTab === 'discovery') {
      return (
        <DiscoveryTab
          articles={discoveryArticles}
          checkpoints={discoveryCheckpoints}
          isSyncing={isSyncingDiscovery}
          isInitialLoading={isLoadingDiscovery}
          onSyncNow={(force) => triggerDiscoverySync(force)}
          settings={settings}
          density={uiPreferences.density}
          onChangeDensity={setDensity}
          searchQuery={searchQuery}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={handleToggleBookmark}
          onOpenArticle={(article) => setActiveReaderArticle(article)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
    }

    if (activeTab === 'ai-labs') {
      return (
        <AiLabsTab
          items={intelData.aiLabs}
          isLoading={isRefreshing}
          searchQuery={searchQuery}
          settings={settings}
          xRuntime={xRuntime}
          density={uiPreferences.density}
          onChangeDensity={setDensity}
          selectedLab={selectedLab}
          onSelectLab={setSelectedLab}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={handleToggleBookmark}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
    }

    if (activeTab === 'research-papers') {
      return (
        <ResearchPapersTab
          papers={intelData.researchPapers}
          isLoading={isRefreshing}
          density={uiPreferences.density}
          onChangeDensity={setDensity}
          settings={settings}
          hallucinationEnabled={settings?.hallucinationOptimizer?.enabled !== false}
          searchQuery={searchQuery}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={handleToggleBookmark}
        />
      );
    }

    if (activeTab === 'founders-socials') {
      return (
        <FoundersSocialsTab
          items={intelData.builderSocials}
          isLoading={isRefreshing}
          xListUrl={settings.xListUrl}
          xProviders={settings.xProviders}
          xRuntime={xRuntime}
          isRefreshingX={isRefreshingX}
          onForceRefreshX={() => runXRefresh(true)}
          density={uiPreferences.density}
          onChangeDensity={setDensity}
          settings={settings}
          hallucinationEnabled={settings?.hallucinationOptimizer?.enabled !== false}
          searchQuery={searchQuery}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={handleToggleBookmark}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
    }

    if (activeTab === 'layoffs-hiring') {
      return (
        <LayoffsHiringTab
          hiringData={hiringData}
          isLoading={isRefreshing}
          monthlyReport={monthlyReport}
          isGeneratingReport={isGeneratingMonthly}
          reportError={monthlyReportError}
          onGenerateReport={handleGenerateMonthlyReport}
          onOpenSettings={() => setSettingsOpen(true)}
          searchQuery={searchQuery}
        />
      );
    }

    if (activeTab === 'startups') {
      return (
        <StartupsTab
          settings={settings}
          xRuntime={xRuntime}
          density={uiPreferences.density}
          onChangeDensity={setDensity}
          selectedStartup={selectedStartup}
          onSelectStartup={setSelectedStartup}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={handleToggleBookmark}
          onSaveCustomStartup={(startupObj) => {
            const clean = { ...startupObj, isLiveLookup: false };
            delete clean.liveNews;
            delete clean.cachedTweetsPreview;
            setSettings((prev) => {
              const existing = prev.customStartups || [];
              if (
                existing.some(
                  (c) => c.name.toLowerCase() === clean.name.toLowerCase()
                )
              ) {
                return prev;
              }
              return { ...prev, customStartups: [...existing, clean] };
            });
          }}
          onAddCustomPortal={(portalObj) => {
            setSettings((prev) => {
              const existing = prev.customJobPortals || [];
              if (
                existing.some(
                  (p) =>
                    p.companyPortalUrl?.toLowerCase() ===
                    portalObj.companyPortalUrl?.toLowerCase()
                )
              ) {
                return prev;
              }
              return { ...prev, customJobPortals: [...existing, portalObj] };
            });
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
    }

    return (
      <PlaceholderViews
        activeTab={activeTab}
        settings={settings}
        intelData={intelData}
        bookmarks={bookmarks}
        onToggleBookmark={handleToggleBookmark}
        searchQuery={searchQuery}
        onOpenSettings={() => setSettingsOpen(true)}
      />
    );
  };

  return (
    <div
      className="min-h-screen flex"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        aiProvider={settings.aiProvider}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onRefresh={() => refreshAllData(settings.rssFeeds, settings.companySlugs)}
          isRefreshing={isRefreshing}
          freshnessLine={freshnessLine}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <ErrorBoundary
            key={activeTab}
            onReset={() => {
              if (activeTab === 'layoffs-hiring') {
                localStorage.removeItem('ai_tech_intel_hiring_cache_v1');
                localStorage.removeItem('ai_tech_intel_monthly_report_v1');
                setMonthlyReport(null);
                refreshAllData(settings.rssFeeds, settings.companySlugs);
              }
            }}
          >
            {renderActiveView()}
          </ErrorBoundary>
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        xRuntime={xRuntime}
        onResetXUsage={handleResetXUsage}
        discoveryCheckpoints={discoveryCheckpoints}
        isSyncingDiscovery={isSyncingDiscovery}
        onSyncDiscovery={(arg) => triggerDiscoverySync(arg === null ? true : arg)}
      />

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        settings={settings}
        density={uiPreferences.density}
        onToggleDensity={setDensity}
        onSelectTab={(tabId) => setActiveTab(tabId)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenLabDrawer={(lab) => {
          setActiveTab('ai-labs');
          setSelectedLab(lab);
        }}
        onOpenStartupDrawer={(startup) => {
          setActiveTab('startups');
          setSelectedStartup(startup);
        }}
        onJumpToLeader={(leader) => {
          setActiveTab('founders-socials');
          setSearchQuery(leader.handle);
        }}
      />

      <ArticleReaderView
        article={activeReaderArticle}
        onClose={() => setActiveReaderArticle(null)}
        settings={settings}
        isBookmarked={Boolean(
          activeReaderArticle?.url && bookmarkedUrls.has(activeReaderArticle.url)
        )}
        onToggleBookmark={handleToggleBookmark}
      />
    </div>
  );
}
