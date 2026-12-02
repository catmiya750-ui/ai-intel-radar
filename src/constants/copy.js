export const COPY = {
  factChecked: 'Fact-checked',
  reportedBySources: (n) => `Reported by ${n} ${n === 1 ? 'source' : 'sources'}`,
  hotRightNow: (n) => `Hot right now (${n})`,
  sourceTypeOfficial: 'Source type: Official',
  exploreNews: 'Explore news',
  sameStoryOtherSources: (n) => `Same story, other sources (${n})`,
  updateNow: 'Update now',
  useOwnAiKey: 'Use your own AI key (optional)',
  companyJobBoards: 'Company job boards',
  densityComfortable: 'Comfortable',
  densityCompact: 'Compact',
};

export const SKILL_LEVEL_LABELS = [
  { level: 0, label: 'Aware', description: 'Know what it is and when to use it' },
  { level: 1, label: 'Learning', description: 'Currently studying or practicing basics' },
  { level: 2, label: 'Can build', description: 'Built small projects or prototypes' },
  { level: 3, label: 'Production ready', description: 'Shipped and maintained in real systems' },
  { level: 4, label: 'Can teach', description: 'Deep mastery; can mentor or architect' },
];

export const TOOLTIPS = {
  trendingScore: 'Ranks how active and relevant an article is right now based on recency, source quality, and how many outlets reported it.',
  factChecked: 'Checks that an AI summary only uses facts directly quoted from the original source.',
  staleSkill: 'Flagged when a skill has not been practiced or logged in more than 90 days.',
  proofAdded: 'At least one project, course, work item, or note is attached as proof of this skill.',
  learningStreak: 'Consecutive days where you logged at least one learning session.',
  companyJobBoards: 'Live openings fetched directly from official company hiring pages.',
};
