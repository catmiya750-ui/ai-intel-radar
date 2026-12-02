import {
  getAllGoals,
  getAllLearningLogs,
  getAllSkills,
  upsertGoals,
  upsertLearningLogs,
  upsertSkills,
} from '../services/articlesDB';
import { loadBookmarks, saveBookmarks } from './dataFetcher';
import { mergeWithDefaults } from './settingsStorage';

export const TARGET_PROFILE_STORAGE_KEY = 'nous_target_profile_v1';
export const UI_PREFS_STORAGE_KEY = 'ai_tech_intel_ui_prefs_v1';

export const DEFAULT_TARGET_PROFILE = {
  targetRole: 'AI / ML Engineer',
  targetCity: 'Bengaluru',
  experienceLevel: '2–5 yrs',
};

export function loadTargetProfile() {
  try {
    const raw = localStorage.getItem(TARGET_PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TARGET_PROFILE };
    const parsed = JSON.parse(raw);
    return {
      targetRole:
        typeof parsed?.targetRole === 'string' && parsed.targetRole.trim()
          ? parsed.targetRole.trim()
          : DEFAULT_TARGET_PROFILE.targetRole,
      targetCity:
        typeof parsed?.targetCity === 'string' && parsed.targetCity.trim()
          ? parsed.targetCity.trim()
          : DEFAULT_TARGET_PROFILE.targetCity,
      experienceLevel:
        typeof parsed?.experienceLevel === 'string' && parsed.experienceLevel.trim()
          ? parsed.experienceLevel.trim()
          : DEFAULT_TARGET_PROFILE.experienceLevel,
    };
  } catch {
    return { ...DEFAULT_TARGET_PROFILE };
  }
}

export function saveTargetProfile(profile) {
  try {
    localStorage.setItem(TARGET_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

function loadLocalUiPrefs() {
  try {
    const raw = localStorage.getItem(UI_PREFS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { density: 'cards' };
  } catch {
    return { density: 'cards' };
  }
}

function dedupeByKey(items = [], key = 'id') {
  const map = new Map();
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const k = item[key];
    if (!k) continue;
    map.set(k, item);
  }
  return Array.from(map.values());
}

export async function buildV2BackupPayload(settings, profile) {
  const [skills, learningLog, goals] = await Promise.all([
    getAllSkills(),
    getAllLearningLogs(),
    getAllGoals(),
  ]);

  let tourCompleted = false;
  try {
    tourCompleted = localStorage.getItem('nous_v2_tour_completed') === '1';
  } catch {
    tourCompleted = false;
  }

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    profile: profile || loadTargetProfile(),
    skills,
    learningLog,
    goals,
    bookmarks: loadBookmarks(),
    localStoragePreferences: {
      uiPreferences: loadLocalUiPrefs(),
      tourCompleted,
    },
  };
}

export async function exportV2BackupJson(settings, profile) {
  const payload = await buildV2BackupPayload(settings, profile);

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nous-v2-backup.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function importV2BackupJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }
  for (const arrayField of ['skills', 'learningLog', 'goals', 'bookmarks']) {
    if (parsed[arrayField] !== undefined && !Array.isArray(parsed[arrayField])) {
      throw new Error(`Invalid backup schema: "${arrayField}" must be an array.`);
    }
  }

  // Supports both v2 full backup and legacy v1 settings-only JSON
  const rawSettings = parsed.settings ? parsed.settings : parsed;
  const mergedSettings = mergeWithDefaults(rawSettings);

  let nextProfile = null;
  if (parsed?.profile && typeof parsed.profile === 'object') {
    nextProfile = {
      ...DEFAULT_TARGET_PROFILE,
      ...parsed.profile,
    };
    saveTargetProfile(nextProfile);
  }

  const dedupedSkills = dedupeByKey(parsed.skills || [], 'id');
  const dedupedLogs = dedupeByKey(parsed.learningLog || [], 'id');
  const dedupedGoals = dedupeByKey(parsed.goals || [], 'id');

  if (dedupedSkills.length > 0) {
    await upsertSkills(dedupedSkills);
  }
  if (dedupedLogs.length > 0) {
    await upsertLearningLogs(dedupedLogs);
  }
  if (dedupedGoals.length > 0) {
    await upsertGoals(dedupedGoals);
  }

  let nextBookmarks = null;
  if (Array.isArray(parsed.bookmarks)) {
    const existing = loadBookmarks();
    nextBookmarks = dedupeByKey([...parsed.bookmarks, ...existing], 'url');
    saveBookmarks(nextBookmarks);
  }

  let nextUiPrefs = null;
  const importedUiPrefs = parsed?.localStoragePreferences?.uiPreferences;
  if (importedUiPrefs && typeof importedUiPrefs === 'object') {
    nextUiPrefs = {
      density: importedUiPrefs.density === 'compact' ? 'compact' : 'cards',
    };
    try {
      localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(nextUiPrefs));
    } catch {
      // Ignore storage errors
    }
  }

  return {
    settings: mergedSettings,
    profile: nextProfile,
    bookmarks: nextBookmarks,
    uiPreferences: nextUiPrefs,
    counts: {
      skills: dedupedSkills.length,
      learningLog: dedupedLogs.length,
      goals: dedupedGoals.length,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks.length : 0,
    },
  };
}
