import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from '../constants/settings';
import { DEFAULT_THEME_ID, VALID_THEME_IDS } from '../constants/themes';
import { PRODUCT_NAME } from '../constants/branding';
import { loadBookmarks, saveBookmarks } from './dataFetcher';
import { loadWatchlist, saveWatchlist } from './watchlist';
import {
  getAllHighlights,
  getAllResearchPapers,
  upsertHighlights,
  upsertResearchPapers,
} from '../services/articlesDB';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw);
    return mergeWithDefaults(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function mergeWithDefaults(candidate) {
  if (!candidate || typeof candidate !== 'object') {
    return structuredClone(DEFAULT_SETTINGS);
  }
  return {
    aiProvider: ['free', 'google', 'groq', 'openrouter'].includes(candidate.aiProvider)
      ? candidate.aiProvider
      : DEFAULT_SETTINGS.aiProvider,
    google: {
      apiKey: typeof candidate.google?.apiKey === 'string' ? candidate.google.apiKey : '',
      model: candidate.google?.model || DEFAULT_SETTINGS.google.model,
    },
    groq: {
      apiKey: typeof candidate.groq?.apiKey === 'string' ? candidate.groq.apiKey : '',
      model: candidate.groq?.model || DEFAULT_SETTINGS.groq.model,
    },
    openrouter: {
      apiKey: typeof candidate.openrouter?.apiKey === 'string' ? candidate.openrouter.apiKey : '',
      model: candidate.openrouter?.model || DEFAULT_SETTINGS.openrouter.model,
    },
    rssFeeds: Array.isArray(candidate.rssFeeds)
      ? candidate.rssFeeds.filter((f) => f && typeof f.url === 'string' && f.url.trim())
      : structuredClone(DEFAULT_SETTINGS.rssFeeds),
    companySlugs: Array.isArray(candidate.companySlugs)
      ? candidate.companySlugs.filter((s) => typeof s === 'string' && s.trim())
      : [...DEFAULT_SETTINGS.companySlugs],
    xListUrl: typeof candidate.xListUrl === 'string' ? candidate.xListUrl : '',
    customLabs: Array.isArray(candidate.customLabs)
      ? candidate.customLabs.filter((l) => l && typeof l.name === 'string' && l.name.trim())
      : [],
    customStartups: Array.isArray(candidate.customStartups)
      ? candidate.customStartups.filter(
          (s) => s && typeof s.name === 'string' && s.name.trim()
        )
      : [],
    customJobPortals: Array.isArray(candidate.customJobPortals)
      ? candidate.customJobPortals.filter(
          (p) => p && typeof p.name === 'string' && p.name.trim()
        )
      : [],
    pexelsApiKey:
      typeof candidate.pexelsApiKey === 'string' ? candidate.pexelsApiKey : '',
    uiPreferences: {
      autoCollapseLongTweets:
        typeof candidate.uiPreferences?.autoCollapseLongTweets === 'boolean'
          ? candidate.uiPreferences.autoCollapseLongTweets
          : true,
      summaryStyle:
        candidate.uiPreferences?.summaryStyle === 'technical'
          ? 'technical'
          : 'simple',
      theme: VALID_THEME_IDS.includes(candidate.uiPreferences?.theme)
        ? candidate.uiPreferences.theme
        : DEFAULT_THEME_ID,
    },
    hallucinationOptimizer: {
      enabled:
        typeof candidate.hallucinationOptimizer?.enabled === 'boolean'
          ? candidate.hallucinationOptimizer.enabled
          : true,
      strictMode:
        typeof candidate.hallucinationOptimizer?.strictMode === 'boolean'
          ? candidate.hallucinationOptimizer.strictMode
          : false,
    },
    xProviders: {
      primaryProvider: ['brightdata', 'weir'].includes(
        candidate.xProviders?.primaryProvider
      )
        ? candidate.xProviders.primaryProvider
        : DEFAULT_SETTINGS.xProviders.primaryProvider,
      brightdata: {
        apiKey:
          typeof candidate.xProviders?.brightdata?.apiKey === 'string'
            ? candidate.xProviders.brightdata.apiKey
            : '',
        endpoint:
          candidate.xProviders?.brightdata?.endpoint ||
          DEFAULT_SETTINGS.xProviders.brightdata.endpoint,
        monthlyLimit: Math.min(
          5000,
          Math.max(
            50,
            Number(candidate.xProviders?.brightdata?.monthlyLimit) ||
              DEFAULT_SETTINGS.xProviders.brightdata.monthlyLimit
          )
        ),
      },
      weir: {
        apiKey:
          typeof candidate.xProviders?.weir?.apiKey === 'string'
            ? candidate.xProviders.weir.apiKey
            : '',
        endpoint:
          candidate.xProviders?.weir?.endpoint ||
          DEFAULT_SETTINGS.xProviders.weir.endpoint,
        monthlyLimit: Math.min(
          5000,
          Math.max(
            50,
            Number(candidate.xProviders?.weir?.monthlyLimit) ||
              DEFAULT_SETTINGS.xProviders.weir.monthlyLimit
          )
        ),
      },
      strictAiFilter:
        typeof candidate.xProviders?.strictAiFilter === 'boolean'
          ? candidate.xProviders.strictAiFilter
          : true,
      customAiKeywords:
        typeof candidate.xProviders?.customAiKeywords === 'string'
          ? candidate.xProviders.customAiKeywords
          : '',
      accounts: Array.isArray(candidate.xProviders?.accounts)
        ? candidate.xProviders.accounts.filter(
            (a) => a && typeof a.handle === 'string' && a.handle.trim()
          )
        : structuredClone(DEFAULT_SETTINGS.xProviders.accounts),
    },
    discovery: {
      sources: {
        ...structuredClone(DEFAULT_SETTINGS.discovery.sources),
        ...(candidate.discovery?.sources &&
        typeof candidate.discovery.sources === 'object'
          ? candidate.discovery.sources
          : {}),
      },
      customRssFeeds: Array.isArray(candidate.discovery?.customRssFeeds)
        ? candidate.discovery.customRssFeeds.filter(
            (f) => f && typeof f.url === 'string' && f.url.trim()
          )
        : [],
      taxonomy:
        candidate.discovery?.taxonomy &&
        typeof candidate.discovery.taxonomy === 'object'
          ? candidate.discovery.taxonomy
          : structuredClone(DEFAULT_SETTINGS.discovery.taxonomy),
      rankingWeights:
        candidate.discovery?.rankingWeights &&
        typeof candidate.discovery.rankingWeights === 'object'
          ? {
              ...DEFAULT_SETTINGS.discovery.rankingWeights,
              ...candidate.discovery.rankingWeights,
            }
          : structuredClone(DEFAULT_SETTINGS.discovery.rankingWeights),
    },
  };
}

export function exportSettingsJson(settings) {
  let savedJobViews = [];
  try {
    const rawViews = localStorage.getItem('nous_saved_job_views_v1');
    savedJobViews = rawViews ? JSON.parse(rawViews) : [];
  } catch {
    savedJobViews = [];
  }

  const payload = JSON.stringify(
    {
      ...settings,
      watchlist: loadWatchlist(),
      bookmarks: loadBookmarks(),
      savedJobViews: Array.isArray(savedJobViews) ? savedJobViews : [],
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${PRODUCT_NAME.toLowerCase()}-settings-backup.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportAllBackupJson(settings) {
  let savedJobViews = [];
  try {
    const rawViews = localStorage.getItem('nous_saved_job_views_v1');
    savedJobViews = rawViews ? JSON.parse(rawViews) : [];
  } catch {
    savedJobViews = [];
  }

  const [researchPapers, highlights] = await Promise.all([
    getAllResearchPapers().catch(() => []),
    getAllHighlights().catch(() => []),
  ]);

  const payload = JSON.stringify(
    {
      ...settings,
      watchlist: loadWatchlist(),
      bookmarks: loadBookmarks(),
      savedJobViews: Array.isArray(savedJobViews) ? savedJobViews : [],
      researchPapers: Array.isArray(researchPapers) ? researchPapers : [],
      highlights: Array.isArray(highlights) ? highlights : [],
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${PRODUCT_NAME.toLowerCase()}-settings-backup.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseImportedSettings(jsonText) {
  const parsed = JSON.parse(jsonText);
  return mergeWithDefaults(parsed);
}

export function importSettingsBackupJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  const nextSettings = mergeWithDefaults(parsed?.settings || parsed);

  let nextWatchlist = null;
  if (Array.isArray(parsed?.watchlist)) {
    saveWatchlist(parsed.watchlist);
    nextWatchlist = loadWatchlist();
  }

  let nextBookmarks = null;
  if (Array.isArray(parsed?.bookmarks)) {
    const existing = loadBookmarks();
    const map = new Map();
    for (const b of existing) {
      if (b?.url) map.set(b.url, b);
    }
    for (const b of parsed.bookmarks) {
      if (!b?.url) continue;
      const prev = map.get(b.url);
      const mergedHighlights = Array.from(
        new Set([...(prev?.highlights || []), ...(b.highlights || [])])
      );
      map.set(b.url, {
        ...prev,
        ...b,
        highlights: mergedHighlights,
      });
    }
    nextBookmarks = Array.from(map.values());
    saveBookmarks(nextBookmarks);
  }

  let nextSavedViews = null;
  if (Array.isArray(parsed?.savedJobViews)) {
    try {
      localStorage.setItem(
        'nous_saved_job_views_v1',
        JSON.stringify(parsed.savedJobViews)
      );
      nextSavedViews = parsed.savedJobViews;
    } catch {
      // Ignore storage errors
    }
  }

  if (Array.isArray(parsed?.researchPapers)) {
    void upsertResearchPapers(parsed.researchPapers);
  }
  if (Array.isArray(parsed?.highlights)) {
    void upsertHighlights(parsed.highlights);
  }

  return {
    settings: nextSettings,
    watchlist: nextWatchlist,
    bookmarks: nextBookmarks,
    savedJobViews: nextSavedViews,
    researchPapersCount: Array.isArray(parsed?.researchPapers) ? parsed.researchPapers.length : 0,
    highlightsCount: Array.isArray(parsed?.highlights) ? parsed.highlights.length : 0,
  };
}

export async function importSettingsBackupAsync(jsonText) {
  const result = importSettingsBackupJson(jsonText);
  const parsed = JSON.parse(jsonText);
  if (Array.isArray(parsed?.researchPapers)) {
    await upsertResearchPapers(parsed.researchPapers);
  }
  if (Array.isArray(parsed?.highlights)) {
    await upsertHighlights(parsed.highlights);
  }
  return result;
}

export async function testProviderConnection(settings) {
  const mode = settings.aiProvider;

  if (mode === 'free') {
    return {
      ok: true,
      message: 'Local keyword extraction & rule-based summary engine is active and ready.',
    };
  }

  if (mode === 'google') {
    const key = settings.google.apiKey.trim();
    if (!key) {
      return { ok: false, message: 'Please enter your Google AI Studio API key first.' };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        return {
          ok: false,
          message: errData?.error?.message || `Google AI Studio returned HTTP ${res.status}.`,
        };
      }
      return {
        ok: true,
        message: `Connected to Google AI Studio (${settings.google.model}).`,
      };
    } catch (err) {
      return { ok: false, message: `Network error: ${err.message}` };
    }
  }

  if (mode === 'groq') {
    const key = settings.groq.apiKey.trim();
    if (!key) {
      return { ok: false, message: 'Please enter your Groq API key first.' };
    }
    try {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        return {
          ok: false,
          message: errData?.error?.message || `Groq API returned HTTP ${res.status}.`,
        };
      }
      return {
        ok: true,
        message: `Connected to Groq (${settings.groq.model}).`,
      };
    } catch (err) {
      return { ok: false, message: `Network error: ${err.message}` };
    }
  }

  if (mode === 'openrouter') {
    const key = settings.openrouter.apiKey.trim();
    const activeModelId = (settings.openrouter.model || '').trim() || 'openrouter/free';
    if (!key) {
      return { ok: false, message: 'Please enter your OpenRouter API key first.' };
    }
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,
          'X-Title': 'AI & Tech Intel Radar',
        },
        body: JSON.stringify({
          model: activeModelId,
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 10,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          message:
            data?.error?.message ||
            data?.message ||
            `OpenRouter returned HTTP ${res.status} for "${activeModelId}".`,
        };
      }
      const returnedModel = data?.model || activeModelId;
      return {
        ok: true,
        message: `Connected! Model returned: ${returnedModel}`,
      };
    } catch (err) {
      return { ok: false, message: `Network error: ${err.message}` };
    }
  }

  return { ok: false, message: 'Unknown AI provider selected.' };
}

export async function fetchOpenRouterFreeModels() {
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) {
    throw new Error(`OpenRouter models API returned HTTP ${res.status}`);
  }
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  const freeModels = list
    .filter((m) => m?.id && (m.id === 'openrouter/free' || m.id.endsWith(':free')))
    .map((m) => ({ id: m.id, name: m.name || m.id }));

  if (!freeModels.some((m) => m.id === 'openrouter/free')) {
    freeModels.unshift({ id: 'openrouter/free', name: 'OpenRouter Auto Free Router' });
  }
  return freeModels;
}
