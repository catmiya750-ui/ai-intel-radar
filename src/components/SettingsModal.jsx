import { useEffect, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Rss,
  Plus,
  Trash2,
  Building2,
  Twitter,
  Download,
  Upload,
  ShieldCheck,
  RotateCcw,
  ArrowLeftRight,
  AtSign,
  Rocket,
  Palette,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DEFAULT_THEME_ID,
  UI_THEMES,
  applyThemeToDocument,
} from '../constants/themes';
import {
  AI_PROVIDERS,
  DEFAULT_SETTINGS,
  GOOGLE_MODELS,
  GROQ_MODELS,
  OPENROUTER_MODELS,
  RSS_CATEGORIES,
  X_HANDLE_CATEGORIES,
} from '../constants/settings';
import { STARTUP_SECTORS } from '../constants/startupsDirectory';
import {
  exportAllBackupJson,
  fetchOpenRouterFreeModels,
  importSettingsBackupAsync,
  testProviderConnection,
} from '../utils/settingsStorage';
import { testXProviderConnection } from '../utils/xProviderManager';
import { PRODUCT_NAME } from '../constants/branding';
import { COPY } from '../copy';
import BrandLogo from './BrandLogo';
import DiscoverySettingsPanel from './DiscoverySettingsPanel';
import WatchlistBar from './WatchlistBar';

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  xRuntime,
  onResetXUsage,
  discoveryCheckpoints,
  isSyncingDiscovery,
  onSyncDiscovery,
  onBackupImported,
  watchlist = [],
  onAddWatchlistTag,
  onRemoveWatchlistTag,
  canInstallApp = false,
  onInstallApp,
  onReplayTour,
}) {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [liveFreeModels, setLiveFreeModels] = useState([]);
  const [loadingFreeModels, setLoadingFreeModels] = useState(false);
  const [freeModelsOpen, setFreeModelsOpen] = useState(false);
  const [freeModelSearch, setFreeModelSearch] = useState('');

  const [newFeedUrl, setNewFeedUrl] = useState('');
  const [newFeedCategory, setNewFeedCategory] = useState(RSS_CATEGORIES[0]);
  const [feedError, setFeedError] = useState('');

  const [newSlug, setNewSlug] = useState('');
  const [slugError, setSlugError] = useState('');

  const [newHandle, setNewHandle] = useState('');
  const [newHandleCategory, setNewHandleCategory] = useState(X_HANDLE_CATEGORIES[0]);
  const [handleError, setHandleError] = useState('');
  const [showXKeys, setShowXKeys] = useState(false);
  const [xTestState, setXTestState] = useState({});

  const [customLabName, setCustomLabName] = useState('');
  const [customLabCountry, setCustomLabCountry] = useState('USA');
  const [customLabRss, setCustomLabRss] = useState('');
  const [customLabKeywords, setCustomLabKeywords] = useState('');
  const [customLabHandles, setCustomLabHandles] = useState('');

  const [csName, setCsName] = useState('');
  const [csCountry, setCsCountry] = useState('US');
  const [csCity, setCsCity] = useState('');
  const [csIsAI, setCsIsAI] = useState(true);
  const [csSector, setCsSector] = useState('AI / Models');
  const [csFunding, setCsFunding] = useState('');
  const [csInvestors, setCsInvestors] = useState('');
  const [csGtm, setCsGtm] = useState('');
  const [csPnlStatus, setCsPnlStatus] = useState('Private / Undisclosed');
  const [csCareersUrl, setCsCareersUrl] = useState('');

  const [importStatus, setImportStatus] = useState(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setTestResult(null);
  }, [settings.aiProvider]);

  if (!isOpen) return null;

  const handleProviderChange = (providerId) => {
    onUpdateSettings({ ...settings, aiProvider: providerId });
  };

  const handleProviderConfigChange = (providerKey, field, value) => {
    onUpdateSettings({
      ...settings,
      [providerKey]: {
        ...settings[providerKey],
        [field]: value,
      },
    });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testProviderConnection(settings);
    setTestResult(result);
    setTesting(false);
  };

  const handleAddFeed = (e) => {
    e.preventDefault();
    const trimmed = newFeedUrl.trim();
    if (!trimmed) {
      setFeedError('Enter an RSS or Atom feed URL.');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setFeedError('URL must start with http:// or https://');
        return;
      }
    } catch {
      setFeedError('Please enter a valid URL (e.g., https://example.com/feed.xml).');
      return;
    }

    if (settings.rssFeeds.some((f) => f.url.toLowerCase() === trimmed.toLowerCase())) {
      setFeedError('This RSS feed URL is already in your list.');
      return;
    }

    const nextFeeds = [
      ...settings.rssFeeds,
      {
        id: `rss-${Date.now()}`,
        url: trimmed,
        category: newFeedCategory,
      },
    ];
    onUpdateSettings({ ...settings, rssFeeds: nextFeeds });
    setNewFeedUrl('');
    setFeedError('');
  };

  const handleDeleteFeed = (id) => {
    onUpdateSettings({
      ...settings,
      rssFeeds: settings.rssFeeds.filter((f) => f.id !== id),
    });
  };

  const handleAddSlug = (e) => {
    e.preventDefault();
    const cleaned = newSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (!cleaned) {
      setSlugError('Enter a valid company slug (e.g., anthropic, scaleai, vercel).');
      return;
    }
    if (settings.companySlugs.includes(cleaned)) {
      setSlugError(`"${cleaned}" is already added.`);
      return;
    }
    onUpdateSettings({
      ...settings,
      companySlugs: [...settings.companySlugs, cleaned],
    });
    setNewSlug('');
    setSlugError('');
  };

  const handleDeleteSlug = (slug) => {
    onUpdateSettings({
      ...settings,
      companySlugs: settings.companySlugs.filter((s) => s !== slug),
    });
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await importSettingsBackupAsync(text);
      onUpdateSettings(result.settings);
      onBackupImported?.(result);
      setImportStatus({
        ok: true,
        message: `Imported settings, watchlist & saved highlights from ${file.name}.`,
      });
    } catch {
      setImportStatus({ ok: false, message: 'Invalid JSON file. Please export a valid settings backup.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleResetDefaults = () => {
    onUpdateSettings(structuredClone(DEFAULT_SETTINGS));
    setTestResult(null);
    setImportStatus({ ok: true, message: 'Settings reset to defaults.' });
  };

  const renderActiveProviderFields = () => {
    if (settings.aiProvider === 'free') {
      return (
        <div className="mt-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs text-emerald-200/90 leading-relaxed">
          Active mode uses local TF-IDF keyword extraction and rule-based sentence scoring. No external requests or API keys are required.
        </div>
      );
    }

    const providerKey = settings.aiProvider;
    const config = settings[providerKey];
    const models =
      providerKey === 'google'
        ? GOOGLE_MODELS
        : providerKey === 'groq'
        ? GROQ_MODELS
        : OPENROUTER_MODELS;

    const keyPlaceholder =
      providerKey === 'google'
        ? 'AIzaSy...'
        : providerKey === 'groq'
        ? 'gsk_...'
        : 'sk-or-v1-...';

    return (
      <div className="mt-4 space-y-3 rounded-xl bg-slate-900/90 border border-slate-800 p-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            API Key
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type={showKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) =>
                handleProviderConfigChange(providerKey, 'apiKey', e.target.value)
              }
              placeholder={keyPlaceholder}
              autoComplete="off"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-9 pr-10 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60 focus:ring-2 focus:ring-cyan-500/20"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-medium text-slate-300">
              Model ID (Manual Entry)
            </label>

            <div className="flex items-center gap-2">
              {providerKey === 'openrouter' && (
                <>
                  {(() => {
                    const trimmed = (config.model || '').trim();
                    const isFree =
                      trimmed === 'openrouter/free' || trimmed.endsWith(':free');
                    return isFree ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Free Tier ($0)
                      </span>
                    ) : trimmed ? (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Warning: This model ID may require paid OpenRouter credits
                      </span>
                    ) : null;
                  })()}

                  <button
                    type="button"
                    disabled={loadingFreeModels}
                    onClick={async () => {
                      setLoadingFreeModels(true);
                      try {
                        const list = await fetchOpenRouterFreeModels();
                        setLiveFreeModels(list);
                        setFreeModelsOpen(true);
                      } catch {
                        setFreeModelsOpen(false);
                      } finally {
                        setLoadingFreeModels(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-cyan-300 cursor-pointer"
                  >
                    {loadingFreeModels && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    Fetch Live :free Models
                  </button>
                </>
              )}
            </div>
          </div>

          <input
            type="text"
            value={config.model || ''}
            onChange={(e) =>
              handleProviderConfigChange(providerKey, 'model', e.target.value)
            }
            onBlur={(e) =>
              handleProviderConfigChange(providerKey, 'model', e.target.value.trim())
            }
            placeholder={
              providerKey === 'openrouter'
                ? 'openrouter/free  or  google/gemma-4-31b:free'
                : providerKey === 'google'
                ? 'gemini-3.8-flash'
                : 'llama-3.3-70b-versatile'
            }
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60 focus:ring-2 focus:ring-cyan-500/20"
          />

          {/* Quick-Fill Preset Chips */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {models.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  handleProviderConfigChange(providerKey, 'model', m.id.trim())
                }
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                  (config.model || '').trim() === m.id
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Searchable Live OpenRouter :free Models Dropdown */}
          {providerKey === 'openrouter' && freeModelsOpen && liveFreeModels.length > 0 && (
            <div className="mt-2.5 rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={freeModelSearch}
                  onChange={(e) => setFreeModelSearch(e.target.value)}
                  placeholder={`Search ${liveFreeModels.length} live :free models...`}
                  className="flex-1 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <button
                  type="button"
                  onClick={() => setFreeModelsOpen(false)}
                  className="text-slate-500 hover:text-slate-200 p-1 cursor-pointer"
                  aria-label="Close live models list"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {liveFreeModels
                  .filter((m) =>
                    m.id.toLowerCase().includes(freeModelSearch.trim().toLowerCase())
                  )
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        handleProviderConfigChange('openrouter', 'model', m.id);
                        setFreeModelsOpen(false);
                      }}
                      className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-900 hover:text-cyan-300 transition-colors cursor-pointer truncate"
                    >
                      {m.id}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Dashboard Settings"
        className="relative z-10 w-full max-w-xl bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col h-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandLogo size={24} />
              <h2 className="text-lg font-semibold text-slate-100">
                {PRODUCT_NAME} Settings
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              All changes are automatically saved to your browser&apos;s localStorage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          {/* APPEARANCE & UI THEME */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                  Appearance &amp; UI Theme
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">
                Instant live preview
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {UI_THEMES.map((theme) => {
                const currentTheme =
                  settings.uiPreferences?.theme || DEFAULT_THEME_ID;
                const isActive = currentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      applyThemeToDocument(theme.id);
                      onUpdateSettings({
                        ...settings,
                        uiPreferences: {
                          ...settings.uiPreferences,
                          theme: theme.id,
                        },
                      });
                    }}
                    className={`text-left rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      isActive
                        ? 'border-cyan-500/70 bg-cyan-500/10'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                    style={
                      isActive
                        ? {
                            borderColor: 'var(--accent-primary)',
                            backgroundColor: 'var(--accent-soft)',
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3.5 w-3.5 rounded-full border border-white/20 shrink-0"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {isActive && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-primary-fg)',
                          }}
                        >
                          <Check className="h-2.5 w-2.5" />
                          Active
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-[var(--text)]">
                        {theme.name}
                      </div>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">
                        {theme.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {onAddWatchlistTag && (
            <WatchlistBar
              watchlist={watchlist}
              onAddTag={onAddWatchlistTag}
              onRemoveTag={onRemoveWatchlistTag}
            />
          )}

          {/* SETTINGS BACKUP & RESTORE */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Settings Backup (nous-settings-backup.json)
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Exports your theme, source settings, custom RSS feeds, ranking weights, and AI provider preferences.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canInstallApp && typeof onInstallApp === 'function' && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  Install Nous App
                </button>
              )}
              <button
                type="button"
                onClick={() => exportAllBackupJson(settings)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </button>
              {typeof onReplayTour === 'function' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onReplayTour();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Replay tour
                </button>
              )}
            </div>
          </section>

          {/* ADVANCED ACCORDION (API Keys, Custom RSS Feeds & Ranking Weights) */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            >
              <span>Advanced ({COPY.useOwnAiKey}, Custom RSS Feeds, Ranking Weights &amp; Source Health)</span>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
              )}
            </button>

            {advancedOpen && (
              <div className="p-4 pt-2 space-y-8 border-t border-[var(--border-subtle)]">
          {/* SECTION A: AI Provider Mode */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section A &middot; {COPY.useOwnAiKey}
              </h3>
            </div>

            <div className="space-y-2.5">
              {AI_PROVIDERS.map((provider) => {
                const selected = settings.aiProvider === provider.id;
                return (
                  <label
                    key={provider.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all ${
                      selected
                        ? 'bg-cyan-500/10 border-cyan-500/40'
                        : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="aiProvider"
                      value={provider.id}
                      checked={selected}
                      onChange={() => handleProviderChange(provider.id)}
                      className="mt-1 h-4 w-4 accent-cyan-400 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-100">
                          {provider.name}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                          {provider.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {provider.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {renderActiveProviderFields()}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                )}
                {testing ? 'Testing Connection...' : 'Test Connection'}
              </button>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Keys are stored only in your browser localStorage.</span>
              </div>
            </div>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                  testResult.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION B: Custom Sources Manager */}
          <section className="space-y-5">
            <div className="flex items-center gap-2">
              <Rss className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section B · Custom Sources Manager
              </h3>
            </div>

            {/* RSS Feeds */}
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Custom RSS / Atom Feed URLs ({settings.rssFeeds.length})
              </label>

              <form onSubmit={handleAddFeed} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={newFeedUrl}
                  onChange={(e) => {
                    setNewFeedUrl(e.target.value);
                    setFeedError('');
                  }}
                  placeholder="https://openai.com/news/rss.xml"
                  className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <select
                  value={newFeedCategory}
                  onChange={(e) => setNewFeedCategory(e.target.value)}
                  className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  {RSS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>

              {feedError && <p className="text-xs text-rose-400">{feedError}</p>}

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {settings.rssFeeds.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2">
                    No custom RSS feeds configured. Add one above.
                  </p>
                ) : (
                  settings.rssFeeds.map((feed) => (
                    <div
                      key={feed.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-slate-200 truncate">{feed.url}</div>
                        <span className="inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700/80">
                          {feed.category}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFeed(feed.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        aria-label={`Delete feed ${feed.url}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Greenhouse / Lever Company Slugs */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                <label className="text-xs font-medium text-slate-300">
                  Greenhouse / Lever Company Slugs ({settings.companySlugs.length})
                </label>
              </div>

              <form onSubmit={handleAddSlug} className="flex gap-2">
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => {
                    setNewSlug(e.target.value);
                    setSlugError('');
                  }}
                  placeholder="e.g., anthropic, scaleai, vercel"
                  className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slug
                </button>
              </form>

              {slugError && <p className="text-xs text-rose-400">{slugError}</p>}

              <div className="flex flex-wrap gap-2">
                {settings.companySlugs.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    No company slugs tracked yet.
                  </p>
                ) : (
                  settings.companySlugs.map((slug) => (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
                    >
                      <span>{slug}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlug(slug)}
                        className="text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                        aria-label={`Remove ${slug}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION C: X (Twitter) List URL & Backup */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Twitter className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section C · X (Twitter) List &amp; Backup
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Curated X (Twitter) List URL
              </label>
              <input
                type="url"
                value={settings.xListUrl}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, xListUrl: e.target.value })
                }
                placeholder="https://x.com/i/lists/1234567890"
                className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Used by the Founders &amp; Socials tab to embed or link your curated list.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => exportSettingsJson(settings)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-cyan-400" />
                Export Settings JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                Import Settings JSON
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={handleResetDefaults}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-transparent hover:bg-slate-900 border border-slate-800 px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            {importStatus && (
              <p
                className={`text-xs ${
                  importStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {importStatus.message}
              </p>
            )}
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION D: X (Twitter) Data Providers (Additive) */}
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Twitter className="h-4 w-4 text-sky-400" />
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                  Section D · X (Twitter) Data Providers
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowXKeys((prev) => !prev)}
                className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                {showXKeys ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showXKeys ? 'Hide Keys' : 'Show Keys'}
              </button>
            </div>

            {/* Provider Priority Toggle */}
            <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-200">
                  Provider Priority (Strict Sequential Failover)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Primary:{' '}
                  <span className="text-cyan-300 font-semibold">
                    {settings.xProviders?.primaryProvider === 'weir'
                      ? 'Weir (weirapp.io)'
                      : 'Bright Data'}
                  </span>{' '}
                  &rarr; Backup:{' '}
                  <span className="text-slate-300">
                    {settings.xProviders?.primaryProvider === 'weir'
                      ? 'Bright Data'
                      : 'Weir (weirapp.io)'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    xProviders: {
                      ...settings.xProviders,
                      primaryProvider:
                        settings.xProviders?.primaryProvider === 'weir'
                          ? 'brightdata'
                          : 'weir',
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-400" />
                Swap Primary
              </button>
            </div>

            {/* Provider 1 (Bright Data) & Provider 2 (Weir) */}
            {[
              { id: 'brightdata', title: 'Provider 1 · Bright Data' },
              { id: 'weir', title: 'Provider 2 · Weir (weirapp.io)' },
            ].map((meta) => {
              const cfg = settings.xProviders?.[meta.id] || {};
              const isPrimary =
                (settings.xProviders?.primaryProvider || 'brightdata') === meta.id;
              const used = xRuntime?.usage?.[meta.id] || 0;
              const limit = Number(cfg.monthlyLimit) || 500;

              return (
                <div
                  key={meta.id}
                  className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {meta.title}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                          isPrimary
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {isPrimary ? 'Primary' : 'Backup'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-300">
                        {used} / {limit} credits
                      </span>
                      <button
                        type="button"
                        onClick={() => onResetXUsage?.(meta.id)}
                        className="rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-300 cursor-pointer"
                      >
                        Reset Counter
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        API Key / Bearer Token
                      </label>
                      <input
                        type={showXKeys ? 'text' : 'password'}
                        value={cfg.apiKey || ''}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            xProviders: {
                              ...settings.xProviders,
                              [meta.id]: { ...cfg, apiKey: e.target.value },
                            },
                          })
                        }
                        placeholder="Bearer token..."
                        autoComplete="off"
                        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Endpoint URL
                        </label>
                        <input
                          type="url"
                          value={cfg.endpoint || ''}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              xProviders: {
                                ...settings.xProviders,
                                [meta.id]: { ...cfg, endpoint: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Monthly Limit
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={5000}
                          value={limit}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              xProviders: {
                                ...settings.xProviders,
                                [meta.id]: {
                                  ...cfg,
                                  monthlyLimit: Math.min(
                                    5000,
                                    Math.max(50, Number(e.target.value) || 500)
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={xTestState[meta.id]?.loading}
                        onClick={async () => {
                          setXTestState((prev) => ({
                            ...prev,
                            [meta.id]: { loading: true, result: null },
                          }));
                          const result = await testXProviderConnection(meta.id, cfg);
                          setXTestState((prev) => ({
                            ...prev,
                            [meta.id]: { loading: false, result },
                          }));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 border border-slate-700 px-3 py-1 text-[11px] font-medium text-slate-200 cursor-pointer"
                      >
                        {xTestState[meta.id]?.loading ? (
                          <Loader2 className="h-3 w-3 animate-spin text-cyan-400" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3 text-cyan-400" />
                        )}
                        Test {meta.id === 'brightdata' ? 'Bright Data' : 'Weir'}
                      </button>

                      {xTestState[meta.id]?.result && (
                        <span
                          className={`text-[11px] ${
                            xTestState[meta.id].result.ok
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {xTestState[meta.id].result.message}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Strict AI-Only Filter & Custom Keywords */}
            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Strict AI-Only Filter (Free Local Processing)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Drops retweets, short replies, and off-topic posts (politics, sports, crypto) locally with zero LLM credits.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.xProviders?.strictAiFilter !== false}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      xProviders: {
                        ...settings.xProviders,
                        strictAiFilter: e.target.checked,
                      },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-emerald-400 cursor-pointer shrink-0"
                />
              </label>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Custom AI Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={settings.xProviders?.customAiKeywords || ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      xProviders: {
                        ...settings.xProviders,
                        customAiKeywords: e.target.value,
                      },
                    })
                  }
                  placeholder="e.g., Claude Code, DeepSeek-R2, Blackwell, MCP"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
              </div>
            </div>

            {/* Custom X Accounts Manager */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-1.5">
                <AtSign className="h-3.5 w-3.5 text-sky-400" />
                <label className="text-xs font-medium text-slate-300">
                  Tracked X Accounts ({(settings.xProviders?.accounts || settings.xProviders?.handles || []).length})
                </label>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = newHandle.trim().replace(/^@+/, '');
                  if (!cleaned || !/^[a-zA-Z0-9_]{1,30}$/.test(cleaned)) {
                    setHandleError('Enter a valid X handle (e.g., @karpathy).');
                    return;
                  }
                  const formatted = `@${cleaned}`;
                  const existing =
                    settings.xProviders?.accounts || settings.xProviders?.handles || [];
                  if (
                    existing.some(
                      (item) => item.handle.toLowerCase() === formatted.toLowerCase()
                    )
                  ) {
                    setHandleError(`${formatted} is already tracked.`);
                    return;
                  }
                  onUpdateSettings({
                    ...settings,
                    xProviders: {
                      ...settings.xProviders,
                      accounts: [
                        ...existing,
                        {
                          name: cleaned,
                          handle: formatted,
                          category: newHandleCategory,
                          role: 'Custom tracked AI account',
                        },
                      ],
                    },
                  });
                  setNewHandle('');
                  setHandleError('');
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={newHandle}
                  onChange={(e) => {
                    setNewHandle(e.target.value);
                    setHandleError('');
                  }}
                  placeholder="@karpathy"
                  className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <select
                  value={newHandleCategory}
                  onChange={(e) => setNewHandleCategory(e.target.value)}
                  className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  {X_HANDLE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 px-3 py-2 text-xs font-semibold text-sky-300 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Handle
                </button>
              </form>

              {handleError && <p className="text-xs text-rose-400">{handleError}</p>}

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {X_HANDLE_CATEGORIES.map((cat) => {
                  const allAccounts =
                    settings.xProviders?.accounts || settings.xProviders?.handles || [];
                  const group = allAccounts.filter((h) => h.category === cat);
                  if (group.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-400">
                        {cat} ({group.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {group.map((entry) => (
                          <span
                            key={entry.handle}
                            title={entry.role || entry.handle}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 text-[11px] text-slate-200"
                          >
                            <span>{entry.name ? `${entry.name} (${entry.handle})` : entry.handle}</span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  xProviders: {
                                    ...settings.xProviders,
                                    accounts: allAccounts.filter(
                                      (h) => h.handle !== entry.handle
                                    ),
                                  },
                                })
                              }
                              className="text-slate-500 hover:text-rose-400 cursor-pointer"
                              aria-label={`Remove ${entry.handle}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION E: Custom AI Labs (Additive) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section E · Custom AI Labs ({(settings.customLabs || []).length})
              </h3>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customLabName.trim()) return;
                const newLab = {
                  id: `custom-lab-${Date.now()}`,
                  name: customLabName.trim(),
                  country: customLabCountry.trim() || 'Global',
                  focus: 'Custom tracked AI lab',
                  website: customLabRss.trim() || 'https://huggingface.co',
                  rssUrl: customLabRss.trim(),
                  arxivQuery: `all:"${customLabName.trim()}"`,
                  hfOrg: customLabName.trim().toLowerCase().replace(/\s+/g, '-'),
                  matchKeywords: customLabKeywords
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  affiliatedHandles: customLabHandles
                    .split(',')
                    .map((s) => s.trim().replace(/^@/, ''))
                    .filter(Boolean),
                };
                if (newLab.matchKeywords.length === 0) {
                  newLab.matchKeywords = [newLab.name];
                }
                onUpdateSettings({
                  ...settings,
                  customLabs: [...(settings.customLabs || []), newLab],
                });
                setCustomLabName('');
                setCustomLabRss('');
                setCustomLabKeywords('');
                setCustomLabHandles('');
              }}
              className="space-y-2.5 rounded-xl bg-slate-900/60 border border-slate-800 p-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={customLabName}
                  onChange={(e) => setCustomLabName(e.target.value)}
                  placeholder="Lab Name (e.g., Krutrim)"
                  className="sm:col-span-2 rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <input
                  type="text"
                  value={customLabCountry}
                  onChange={(e) => setCustomLabCountry(e.target.value)}
                  placeholder="Country (e.g., India)"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
              </div>
              <input
                type="url"
                value={customLabRss}
                onChange={(e) => setCustomLabRss(e.target.value)}
                placeholder="Official Blog RSS URL (optional)"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customLabKeywords}
                  onChange={(e) => setCustomLabKeywords(e.target.value)}
                  placeholder="matchKeywords: Krutrim, Krutrim-2"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <input
                  type="text"
                  value={customLabHandles}
                  onChange={(e) => setCustomLabHandles(e.target.value)}
                  placeholder="affiliatedHandles: sama, gdb"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 px-3 py-1.5 text-xs font-semibold text-cyan-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Lab
              </button>
            </form>

            {(settings.customLabs || []).length > 0 && (
              <div className="space-y-1.5">
                {settings.customLabs.map((lab) => (
                  <div
                    key={lab.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100">{lab.name}</span>{' '}
                      <span className="text-slate-400">({lab.country})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          customLabs: settings.customLabs.filter((l) => l.id !== lab.id),
                        })
                      }
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      aria-label={`Remove ${lab.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION F: Custom Startups (Additive) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Rocket className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section F · Custom Startups ({(settings.customStartups || []).length})
              </h3>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!csName.trim()) return;
                const flagMap = {
                  US: '🇺🇸',
                  India: '🇮🇳',
                  China: '🇨🇳',
                  UK: '🇬🇧',
                  Japan: '🇯🇵',
                  'South Korea': '🇰🇷',
                };
                const newStartup = {
                  id: `custom-startup-${Date.now()}`,
                  name: csName.trim(),
                  country: csCountry,
                  city: csCity.trim() || csCountry,
                  flag: flagMap[csCountry] || '🌐',
                  isAI: csIsAI,
                  sector: csSector,
                  founded: new Date().getFullYear(),
                  website: 'https://news.ycombinator.com',
                  careersUrl: csCareersUrl.trim() || undefined,
                  stage: 'Established / Growth',
                  summary: csGtm.trim() || `Custom tracked startup in ${csCountry}.`,
                  funding: {
                    totalRaised: csFunding.trim() || 'Undisclosed',
                    latestRound: csFunding.trim() || 'Undisclosed',
                    valuation: 'Undisclosed',
                    rounds: [],
                  },
                  investors: csInvestors
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  marketing: {
                    businessModel: csGtm.trim() || 'B2B / Consumer',
                    targetAudience: 'Target customers',
                    gtmStrategy: csGtm.trim() || 'Product-Led & Direct Sales',
                    acquisitionChannels: ['Direct', 'Community'],
                    pricingModel: 'Subscription / Usage',
                  },
                  financials: {
                    status: csPnlStatus,
                    latestRevenue: 'Private — Undisclosed',
                    netProfitLoss: 'Private — Undisclosed',
                    fiscalPeriod: 'Current',
                    sourceNote: 'User-Added Custom Startup',
                  },
                  matchKeywords: [csName.trim()],
                };
                onUpdateSettings({
                  ...settings,
                  customStartups: [...(settings.customStartups || []), newStartup],
                });
                setCsName('');
                setCsCity('');
                setCsFunding('');
                setCsInvestors('');
                setCsGtm('');
                setCsCareersUrl('');
              }}
              className="space-y-2.5 rounded-xl bg-slate-900/60 border border-slate-800 p-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={csName}
                  onChange={(e) => setCsName(e.target.value)}
                  placeholder="Startup Name"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <select
                  value={csCountry}
                  onChange={(e) => setCsCountry(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  {['US', 'India', 'China', 'UK', 'Japan', 'South Korea'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={csCity}
                  onChange={(e) => setCsCity(e.target.value)}
                  placeholder="City (e.g., London, UK)"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={csIsAI ? 'ai' : 'non-ai'}
                  onChange={(e) => setCsIsAI(e.target.value === 'ai')}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  <option value="ai">AI Startup</option>
                  <option value="non-ai">Non-AI Startup</option>
                </select>
                <select
                  value={csSector}
                  onChange={(e) => setCsSector(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  {STARTUP_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
                <select
                  value={csPnlStatus}
                  onChange={(e) => setCsPnlStatus(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
                >
                  {[
                    'Profitable',
                    'Narrowing Losses',
                    'High-Growth / Burning',
                    'Private / Undisclosed',
                  ].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={csFunding}
                  onChange={(e) => setCsFunding(e.target.value)}
                  placeholder="Funding (e.g., $50M Series B)"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
                <input
                  type="text"
                  value={csInvestors}
                  onChange={(e) => setCsInvestors(e.target.value)}
                  placeholder="Investors (comma-separated)"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              <input
                type="text"
                value={csGtm}
                onChange={(e) => setCsGtm(e.target.value)}
                placeholder="Marketing / GTM Summary"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
              />

              <input
                type="url"
                value={csCareersUrl}
                onChange={(e) => setCsCareersUrl(e.target.value)}
                placeholder="Careers Portal URL (optional, e.g., https://company.com/careers)"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
              />

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 px-3 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Startup
              </button>
            </form>

            {(settings.customStartups || []).length > 0 && (
              <div className="space-y-1.5">
                {settings.customStartups.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100">{st.name}</span>{' '}
                      <span className="text-slate-400">
                        ({st.country} · {st.isAI ? 'AI' : 'Non-AI'})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          customStartups: settings.customStartups.filter(
                            (item) => item.id !== st.id
                          ),
                        })
                      }
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      aria-label={`Remove ${st.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION G: Fact-check Verification (Additive) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section G · Fact-check Verification
              </h3>
            </div>

            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Enable Fact-check Verification &amp; Badges
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Scores primary items and cross-checks AI summaries against raw source numbers, quotes, and entities (0 extra LLM tokens).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.hallucinationOptimizer?.enabled !== false}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      hallucinationOptimizer: {
                        ...settings.hallucinationOptimizer,
                        enabled: e.target.checked,
                      },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-emerald-400 cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 pt-2 border-t border-slate-800/80 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Strict Mode: Hide AI summaries below 90% and show raw source text instead
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Enforces 90%+ strict factual grounding on all generated AI summaries and briefs.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings.hallucinationOptimizer?.strictMode)}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      hallucinationOptimizer: {
                        ...settings.hallucinationOptimizer,
                        strictMode: e.target.checked,
                      },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-emerald-400 cursor-pointer shrink-0"
                />
              </label>
            </div>
          </section>

          <hr className="border-slate-800/80" />

          {/* SECTION H: Reading & Summary Preferences (Additive) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Section H · Reading &amp; Summary Preferences
              </h3>
            </div>

            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Auto-collapse long tweets (&gt;240 characters)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Shows a clean 3-line preview with a &ldquo;Read Full Tweet&rdquo; toggle and &ldquo;Easy Summary&rdquo; button.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.uiPreferences?.autoCollapseLongTweets !== false}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      uiPreferences: {
                        ...settings.uiPreferences,
                        autoCollapseLongTweets: e.target.checked,
                      },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-violet-400 cursor-pointer shrink-0"
                />
              </label>

              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-semibold text-slate-100 mb-1.5">
                  Easy Summary Style
                </label>
                <select
                  value={settings.uiPreferences?.summaryStyle || 'simple'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      uiPreferences: {
                        ...settings.uiPreferences,
                        summaryStyle: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                >
                  <option value="simple">Super Simple (Plain English)</option>
                  <option value="technical">Technical TL;DR</option>
                </select>
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-semibold text-slate-100 mb-1">
                  Pexels API Key (Optional Reader Photo Fallback)
                </label>
                <p className="text-[11px] text-slate-400 mb-1.5">
                  When an article has no lead image, fetch 1 relevant landscape photo from Pexels (cached 24h).
                </p>
                <input
                  type="password"
                  value={settings.pexelsApiKey || ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pexelsApiKey: e.target.value,
                    })
                  }
                  placeholder="Optional Pexels API key..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
              </div>
            </div>
          </section>

          <DiscoverySettingsPanel
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            checkpoints={discoveryCheckpoints}
            isSyncing={isSyncingDiscovery}
            onSyncSources={onSyncDiscovery}
          />
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950/90 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
