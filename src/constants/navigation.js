import {
  Radar,
  Compass,
  AtSign,
  BookOpen,
  Briefcase,
  Bookmark,
} from 'lucide-react';

export const PRIMARY_NAV_TABS = [
  {
    id: 'today',
    label: 'Today',
    shortLabel: 'Today',
    icon: Radar,
    description: 'Daily AI & Tech Radar, top stories & builder briefing.',
  },
  {
    id: 'discovery',
    label: 'Explore News',
    shortLabel: 'Explore',
    icon: Compass,
    description: 'All 7 free sources, clustered stories & live filters.',
  },
  {
    id: 'founders-socials',
    label: 'X & Founders',
    shortLabel: 'Founders',
    icon: AtSign,
    description: 'Live X / Twitter builder & AI lab signal stream.',
  },
  {
    id: 'research-papers',
    label: 'Research',
    shortLabel: 'Research',
    icon: BookOpen,
    description: 'Open-access arXiv & Hugging Face preprints with Easy Summary.',
  },
  {
    id: 'market',
    label: 'Live Jobs',
    shortLabel: 'Jobs',
    icon: Briefcase,
    description: 'Live MNC & Startup job boards + Layoffs & Hiring Radar.',
  },
  {
    id: 'bookmarks',
    label: 'Saved',
    shortLabel: 'Saved',
    icon: Bookmark,
    description: 'Your local vault of bookmarked articles, papers & jobs.',
  },
];

export const NAV_TABS = PRIMARY_NAV_TABS;
