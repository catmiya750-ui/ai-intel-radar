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
import MobileNav from './components/MobileNav';
import TodayTab from './components/TodayTab';
import MySkillsTab from './components/MySkillsTab';
import MarketTab from './components/MarketTab';
import JournalRoadmapTab from './components/JournalRoadmapTab';
import ExploreDrawer from './components/ExploreDrawer';
import OnboardingTour, { TOUR_COMPLETED_KEY } from './components/OnboardingTour';
import ErrorBoundary from './components/ErrorBoundary';
import {
  deleteGoal,
  deleteLearningLog,
  deleteSkill,
  getAllArticles,
  getAllDemandSnapshots,
  getAllGoals,
  getAllLearningLogs,
  getAllSkills,
  getAllSyncCheckpoints,
  upsertGoal,
  upsertGoals,
  upsertLearningLog,
  upsertSkill,
  upsertSkills,
} from './services/articlesDB';
import { flattenCachedJobs, loadJobsCacheV2 } from './utils/jobsFetcher';
import {
  analyzeMarketSkillStats,
  calculateRoleReadiness,
  getTopGapSkills,
} from './services/gapAnalyzer';
import { generateAutoRoadmap } from './services/roadmapGenerator';
import { scoreAndRankArticles } from './services/articleRanker';
import { SKILL_TAXONOMY } from './data/skillTaxonomy';
import { loadTargetProfile, saveTargetProfile } from './utils/v2Backup';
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
  const [activeTab, setActiveTab] = useState('today');
  const [exploreOpen, setExploreOpen] = useState(false);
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

  // Nous v2 Phase 1 & 2: Target Profile, My Skills, Learning Journal, Roadmap Goals & Market Gap Engine
  const [targetProfile, setTargetProfile] = useState(() => loadTargetProfile());
  const [skills, setSkills] = useState([]);
  const [learningLogs, setLearningLogs] = useState([]);
  const [goals, setGoals] = useState([]);
  const [demandSnapshots, setDemandSnapshots] = useState([]);
  const [marketJobs, setMarketJobs] = useState(() => flattenCachedJobs(loadJobsCacheV2()));
  const [isBuildingRoadmap, setIsBuildingRoadmap] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem('nous_pwa_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return !localStorage.getItem(TOUR_COMPLETED_KEY);
    } catch {
      return false;
    }
  });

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
    saveTargetProfile(targetProfile);
  }, [targetProfile]);

  const reloadV2Stores = useCallback(async () => {
    const [sk, logs, gl, snaps] = await Promise.all([
      getAllSkills(),
      getAllLearningLogs(),
      getAllGoals(),
      getAllDemandSnapshots(),
    ]);
    setSkills(sk);
    setLearningLogs(logs);
    setGoals(gl);
    setDemandSnapshots(snaps);
  }, []);

  useEffect(() => {
    reloadV2Stores().catch(() => { });
  }, [reloadV2Stores]);

  const handleSaveSkill = async (skillObj) => {
    await upsertSkill(skillObj);
    await reloadV2Stores();
  };

  const handleSaveManySkills = async (list) => {
    await upsertSkills(list);
    await reloadV2Stores();
  };

  const handleDeleteSkill = async (id) => {
    await deleteSkill(id);
    await reloadV2Stores();
  };

  const handleAddLearningLog = async (entry) => {
    await upsertLearningLog(entry);
    // Auto-update lastPracticed on linked skills (clearing Stale badge)
    const linked = new Set(entry.skillIds || []);
    if (linked.size > 0) {
      const practicedIso = entry.date
        ? new Date(entry.date).toISOString()
        : new Date().toISOString();
      const updated = skills
        .filter((s) => linked.has(s.id))
        .map((s) => ({ ...s, lastPracticed: practicedIso, updatedAt: new Date().toISOString() }));
      if (updated.length > 0) {
        await upsertSkills(updated);
      }
    }
    await reloadV2Stores();
  };

  const handleDeleteLearningLog = async (id) => {
    await deleteLearningLog(id);
    await reloadV2Stores();
  };

  const handleSaveGoal = async (goalObj) => {
    await upsertGoal(goalObj);
    await reloadV2Stores();
  };

  const handleDeleteGoal = async (id) => {
    await deleteGoal(id);
    await reloadV2Stores();
  };

  const marketAnalysis = useMemo(
    () =>
      analyzeMarketSkillStats({
        jobs: marketJobs,
        targetProfile,
        demandSnapshots,
        articles: discoveryArticles,
        userSkills: skills,
        learningLogs,
      }),
    [marketJobs, targetProfile, demandSnapshots, discoveryArticles, skills, learningLogs]
  );

  const topGapSkills = useMemo(
    () => getTopGapSkills(marketAnalysis.stats, targetProfile, 5),
    [marketAnalysis.stats, targetProfile]
  );

  const roleReadiness = useMemo(
    () => calculateRoleReadiness(skills, marketAnalysis.stats),
    [skills, marketAnalysis.stats]
  );

  const rankedDiscoveryArticles = useMemo(() => {
    if (!discoveryArticles.length) return discoveryArticles;
    const gapSkillIds = topGapSkills.map((g) => g.skillId);
    if (gapSkillIds.length === 0) return discoveryArticles;
    return scoreAndRankArticles(discoveryArticles, {
      taxonomy: settings?.discovery?.taxonomy,
      weights: settings?.discovery?.rankingWeights,
      gapSkillIds,
    }).sort((a, b) => (b.scores?.trending || 0) - (a.scores?.trending || 0));
  }, [discoveryArticles, topGapSkills, settings?.discovery?.taxonomy, settings?.discovery?.rankingWeights]);

  const handleJobsSynced = useCallback(() => {
    setMarketJobs(flattenCachedJobs(loadJobsCacheV2()));
    getAllDemandSnapshots()
      .then((snaps) => setDemandSnapshots(snaps))
      .catch(() => { });
  }, []);

  const handleQuickLogSkill = async (gap) => {
    if (!gap?.skillId) return;
    await handleAddLearningLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      topic: `${gap.name} practice session`,
      sourceType: 'project',
      sourceUrl: '',
      skillIds: [gap.skillId],
      minutesSpent: 30,
      date: new Date().toISOString().slice(0, 10),
      note: gap.reason || '',
    });
  };

  const handleStartWeeklyGoal = async (gap) => {
    if (gap?.skillId) {
      await handleSaveGoal({
        id: `goal_week_${gap.skillId}_${Date.now()}`,
        skillId: gap.skillId,
        title: `Build practical fluency in ${gap.name}`,
        phase: '30d',
        completed: false,
        targetDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      });
    }
    setActiveTab('journal-roadmap');
  };

  const handleAutoBuildRoadmap = async () => {
    setIsBuildingRoadmap(true);
    try {
      const result = await generateAutoRoadmap(topGapSkills, targetProfile, settings);
      if (Array.isArray(result?.goals) && result.goals.length > 0) {
        await upsertGoals(result.goals);
        await reloadV2Stores();
      }
    } finally {
      setIsBuildingRoadmap(false);
    }
  };

  const handleBumpSkillLevel = async (skillId, goalTitle, evidenceUrl) => {
    const existing = skills.find((s) => s.id === skillId);
    const tax = SKILL_TAXONOMY.find((t) => t.id === skillId);
    const nowIso = new Date().toISOString();
    const nextLevel = Math.min(4, (existing?.level ?? 0) + 1);
    const nextEvidence = [...(existing?.evidence || [])];
    if (evidenceUrl || goalTitle) {
      nextEvidence.push({
        type: 'project',
        title: goalTitle || 'Roadmap milestone',
        url: evidenceUrl || '',
        hours: 0,
      });
    }
    await handleSaveSkill({
      id: skillId,
      name: existing?.name || tax?.name || skillId,
      category: existing?.category || tax?.category || 'Core',
      level: nextLevel,
      targetLevel: Math.max(existing?.targetLevel || 3, nextLevel),
      lastPracticed: nowIso,
      evidence: nextEvidence,
      updatedAt: nowIso,
    });
  };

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

  // Listen for browser PWA install prompt (beforeinstallprompt)
  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } finally {
      setDeferredInstallPrompt(null);
    }
  };

  const handleDismissInstallBanner = () => {
    setInstallBannerDismissed(true);
    try {
      localStorage.setItem('nous_pwa_banner_dismissed', '1');
    } catch {
      // Ignore storage errors
    }
  };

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
    if (activeTab === 'today') {
      return (
        <TodayTab
          targetProfile={targetProfile}
          skills={skills}
          learningLogs={learningLogs}
          discoveryArticles={rankedDiscoveryArticles}
          intelData={intelData}
          roleReadiness={roleReadiness}
          topGapSkills={topGapSkills}
          isLoadingInitial={isLoadingDiscovery}
          onSelectTab={setActiveTab}
          onOpenArticle={(article) => setActiveReaderArticle(article)}
          onOpenExplore={() => setExploreOpen(true)}
          onQuickLogSkill={handleQuickLogSkill}
          onStartWeeklyGoal={handleStartWeeklyGoal}
        />
      );
    }

    if (activeTab === 'my-skills') {
      return (
        <MySkillsTab
          skills={skills}
          learningLogs={learningLogs}
          marketSkillStats={marketAnalysis.stats}
          targetProfile={targetProfile}
          onUpdateTargetProfile={setTargetProfile}
          onSaveSkill={handleSaveSkill}
          onSaveManySkills={handleSaveManySkills}
          onDeleteSkill={handleDeleteSkill}
        />
      );
    }

    if (activeTab === 'market') {
      return (
        <MarketTab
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
          hiringData={hiringData}
          isRefreshing={isRefreshing}
          monthlyReport={monthlyReport}
          isGeneratingMonthly={isGeneratingMonthly}
          monthlyReportError={monthlyReportError}
          onGenerateMonthlyReport={handleGenerateMonthlyReport}
          userSkills={skills}
          targetProfile={targetProfile}
          marketSkillStats={marketAnalysis.stats}
          totalTargetJobs={marketAnalysis.totalTargetJobs}
          isBaselineWeek={marketAnalysis.isBaselineWeek}
          onJobsSynced={handleJobsSynced}
          onAddMissingSkill={handleSaveSkill}
        />
      );
    }

    if (activeTab === 'journal-roadmap') {
      return (
        <JournalRoadmapTab
          skills={skills}
          learningLogs={learningLogs}
          goals={goals}
          onAddLearningLog={handleAddLearningLog}
          onDeleteLearningLog={handleDeleteLearningLog}
          onSaveGoal={handleSaveGoal}
          onDeleteGoal={handleDeleteGoal}
          onAutoBuildRoadmap={handleAutoBuildRoadmap}
          isBuildingRoadmap={isBuildingRoadmap}
          onBumpSkillLevel={handleBumpSkillLevel}
        />
      );
    }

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
        onOpenExplore={() => setExploreOpen(true)}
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

        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-6 max-w-7xl w-full mx-auto">
          {deferredInstallPrompt && !installBannerDismissed && (
            <div className="md:hidden mb-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Install Nous App
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  Add to your home screen for offline access.
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  Install
                </button>
                <button
                  type="button"
                  onClick={handleDismissInstallBanner}
                  aria-label="Dismiss install banner"
                  className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  &times;
                </button>
              </div>
            </div>
          )}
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
        targetProfile={targetProfile}
        onV2DataImported={(res) => {
          if (res?.profile) setTargetProfile(res.profile);
          if (Array.isArray(res?.bookmarks)) setBookmarks(res.bookmarks);
          if (res?.uiPreferences) setUiPreferences(res.uiPreferences);
          reloadV2Stores();
        }}
        onReplayTour={() => {
          try {
            localStorage.removeItem(TOUR_COMPLETED_KEY);
          } catch {
            // Ignore storage errors
          }
          setTourOpen(true);
        }}
        canInstallApp={Boolean(deferredInstallPrompt)}
        onInstallApp={handleInstallApp}
      />

      <MobileNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <ExploreDrawer
        isOpen={exploreOpen}
        onClose={() => setExploreOpen(false)}
        intelData={intelData}
        discoveryArticles={discoveryArticles}
        discoveryCheckpoints={discoveryCheckpoints}
        isSyncingDiscovery={isSyncingDiscovery}
        isLoadingDiscovery={isLoadingDiscovery}
        onSyncDiscovery={(force) => triggerDiscoverySync(force)}
        settings={settings}
        xRuntime={xRuntime}
        density={uiPreferences.density}
        onChangeDensity={setDensity}
        selectedLab={selectedLab}
        onSelectLab={setSelectedLab}
        radarReport={radarReport}
        isGeneratingRadar={isGeneratingRadar}
        analysisError={analysisError}
        onGenerateRadar={handleGenerateFreshRadar}
        searchQuery={searchQuery}
        bookmarks={bookmarks}
        bookmarkedUrls={bookmarkedUrls}
        onToggleBookmark={handleToggleBookmark}
        onOpenArticle={(article) => setActiveReaderArticle(article)}
        onOpenSettings={() => setSettingsOpen(true)}
        isRefreshing={isRefreshing}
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
        skills={skills}
        onMarkAsLearned={handleAddLearningLog}
      />

      <OnboardingTour
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        onSelectTab={setActiveTab}
      />
    </div>
  );
}
