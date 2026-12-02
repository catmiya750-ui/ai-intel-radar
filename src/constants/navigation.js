import { Sun, Layers, Briefcase, BookOpen } from 'lucide-react';

export const PRIMARY_NAV_TABS = [
  {
    id: 'today',
    label: 'Today',
    shortLabel: 'Today',
    icon: Sun,
    description: 'Home overview, weekly focus & recommended reading.',
  },
  {
    id: 'my-skills',
    label: 'My Skills',
    shortLabel: 'My Skills',
    icon: Layers,
    description: 'Skill inventory, 0–4 levels, proof & stale tracking.',
  },
  {
    id: 'market',
    label: 'Market',
    shortLabel: 'Market',
    icon: Briefcase,
    description: 'Live company job boards, hiring radar & role demand.',
  },
  {
    id: 'journal-roadmap',
    label: 'Journal & Roadmap',
    shortLabel: 'Journal',
    icon: BookOpen,
    description: 'Learning log, streak & 30/60/90-day career roadmap.',
  },
];

// Keep NAV_TABS exported for CommandPalette compatibility
export const NAV_TABS = PRIMARY_NAV_TABS;
