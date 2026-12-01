export const DEFAULT_THEME_ID = 'linear-zinc';

export const UI_THEMES = [
  {
    id: 'linear-zinc',
    name: 'Linear Zinc Dark',
    description: 'Default sleek dark workspace',
    mode: 'dark',
    swatches: ['#09090b', '#121216', '#06b6d4'],
  },
  {
    id: 'obsidian-amber',
    name: 'Obsidian & Amber',
    description: 'Sharp terminal density with gold & emerald signals',
    mode: 'dark',
    swatches: ['#050505', '#0f0f12', '#f59e0b'],
  },
  {
    id: 'editorial-paper',
    name: 'Warm Editorial Paper',
    description: 'Calm daytime light mode for long reading',
    mode: 'light',
    swatches: ['#f7f6f2', '#ffffff', '#15803d'],
  },
  {
    id: 'midnight-bento',
    name: 'Midnight Navy Bento',
    description: 'Soft rounded slate cards with teal & coral accents',
    mode: 'dark',
    swatches: ['#0b1120', '#151e32', '#2dd4bf'],
  },
  {
    id: 'swiss-mono',
    name: 'Swiss Monochrome',
    description: 'High-contrast crisp borders with Signal Blue',
    mode: 'light',
    swatches: ['#f4f4f5', '#ffffff', '#2563eb'],
  },
];

export const VALID_THEME_IDS = UI_THEMES.map((t) => t.id);

export function applyThemeToDocument(themeId) {
  if (typeof document === 'undefined') return;
  const resolved = VALID_THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME_ID;
  const meta = UI_THEMES.find((t) => t.id === resolved) || UI_THEMES[0];
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', meta.mode === 'dark');
  root.style.colorScheme = meta.mode;
}
