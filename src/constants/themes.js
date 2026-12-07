export const DEFAULT_THEME_ID = 'linear-zinc';

export const UI_THEMES = [
  {
    id: 'editorial-paper',
    name: 'Light',
    description: 'Clean #F8FAFB daytime canvas with high-contrast slate typography',
    mode: 'light',
    swatches: ['#F8FAFB', '#FFFFFF', '#0E7490'],
  },
  {
    id: 'linear-zinc',
    name: 'Dark',
    description: 'Low-glare #0B1115 slate workspace for focused reading',
    mode: 'dark',
    swatches: ['#0B1115', '#121A20', '#22D3EE'],
  },
  {
    id: 'system',
    name: 'System',
    description: 'Automatically matches your OS light or dark preference',
    mode: 'system',
    swatches: ['#F8FAFB', '#0B1115', '#0E7490'],
  },
];

export const VALID_THEME_IDS = UI_THEMES.map((t) => t.id);

export function normalizeThemeId(themeId) {
  return VALID_THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME_ID;
}

export function resolveThemeId(themeId) {
  const normalized = normalizeThemeId(themeId);
  if (normalized === 'system') {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'linear-zinc' : 'editorial-paper';
  }
  return normalized;
}

export function applyThemeToDocument(themeId) {
  if (typeof document === 'undefined') return;
  const resolved = resolveThemeId(themeId);
  const isLight = resolved === 'editorial-paper';
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', !isLight);
  root.style.colorScheme = isLight ? 'light' : 'dark';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isLight ? '#F8FAFB' : '#0B1115');
  }
}
