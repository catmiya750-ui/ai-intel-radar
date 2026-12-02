export const DEFAULT_THEME_ID = 'linear-zinc';

export const UI_THEMES = [
  {
    id: 'linear-zinc',
    name: 'Linear Zinc (Dark)',
    description: 'Clean, low-glare dark workspace for focused research',
    mode: 'dark',
    swatches: ['#09090b', '#121216', '#06b6d4'],
  },
  {
    id: 'editorial-paper',
    name: 'Editorial Paper (Light)',
    description: 'Calm warm daytime light mode for long reading',
    mode: 'light',
    swatches: ['#f7f6f2', '#ffffff', '#15803d'],
  },
];

export const VALID_THEME_IDS = UI_THEMES.map((t) => t.id);

export function normalizeThemeId(themeId) {
  return VALID_THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME_ID;
}

export function applyThemeToDocument(themeId) {
  if (typeof document === 'undefined') return;
  const resolved = normalizeThemeId(themeId);
  const meta = UI_THEMES.find((t) => t.id === resolved) || UI_THEMES[0];
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', meta.mode === 'dark');
  root.style.colorScheme = meta.mode;
}
