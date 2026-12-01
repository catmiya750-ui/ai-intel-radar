import {
  Radar,
  Compass,
  Cpu,
  BookOpen,
  Users,
  Briefcase,
  Rocket,
  Bookmark,
} from 'lucide-react';

export const NAV_TABS = [
  {
    id: 'daily-radar',
    label: 'Daily Career Radar',
    shortLabel: 'Home',
    icon: Radar,
    description: 'Executive briefing, signal velocity, and top career intel.',
  },
  {
    id: 'discovery',
    label: 'Discovery',
    shortLabel: 'Discovery',
    icon: Compass,
    description: 'Real-time free tech & business articles with story clustering.',
  },
  {
    id: 'ai-labs',
    label: 'AI Labs & Big Tech',
    shortLabel: 'AI Labs',
    icon: Cpu,
    description: 'Frontier lab releases, model updates, and infrastructure news.',
  },
  {
    id: 'research-papers',
    label: 'Research & Papers',
    shortLabel: 'Research',
    icon: BookOpen,
    description: 'ArXiv preprints, benchmarks, and technical breakthroughs.',
  },
  {
    id: 'founders-socials',
    label: 'Founders & Socials',
    shortLabel: 'Socials',
    icon: Users,
    description: 'Curated X (Twitter) list signals from founders and researchers.',
  },
  {
    id: 'layoffs-hiring',
    label: 'Layoffs & Hiring Radar',
    shortLabel: 'Hiring',
    icon: Briefcase,
    description: 'Greenhouse & Lever role tracking alongside layoff alerts.',
  },
  {
    id: 'startups',
    label: 'Startups',
    shortLabel: 'Startups',
    icon: Rocket,
    description: 'AI & Non-AI startups across 6 global hubs: funding, GTM, and P&L.',
  },
  {
    id: 'saved-bookmarks',
    label: 'Saved / Bookmarks',
    shortLabel: 'Saved',
    icon: Bookmark,
    description: 'Bookmarked articles, papers, and job leads for later.',
  },
];
