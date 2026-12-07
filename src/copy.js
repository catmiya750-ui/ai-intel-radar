export const COPY = {
  factChecked: 'Fact-checked',
  reportedBySources: (n) => `Reported by ${n} ${n === 1 ? 'source' : 'sources'}`,
  hotRightNow: (n) => (n !== undefined ? `Hot right now (${n})` : 'Hot right now'),
  sourceTypeOfficial: 'Source type: Official',
  exploreNews: 'Explore news',
  sameStoryOtherSources: (n) => `Same story, other sources (${n})`,
  updateNow: 'Update now',
  useOwnAiKey: 'Use your own AI key (optional)',
  companyJobBoards: 'Company job boards',
  densityComfortable: 'Comfortable',
  densityCompact: 'Compact',
};

export const TOOLTIPS = {
  trendingScore: 'Ranks how active and relevant an article is right now based on recency, source quality, and how many outlets reported it.',
  factChecked: 'Checks that an AI summary only uses facts directly quoted from the original source.',
  companyJobBoards: 'Live openings fetched directly from official company hiring pages.',
  watchlist: 'Track specific companies or keywords locally. Matching articles, papers, and jobs are highlighted across Nous.',
  hiringPulse: 'Compares open roles from the latest sync against the previous cached sync to spot expanding teams.',
  listenReader: 'Uses your browser built-in text-to-speech engine to read the article aloud at $0 cost.',
  companyIntel: 'Click any company name to view its recent news, releases, and live open roles in one place.',
  paperBreakdown: 'Formats a research paper into Problem, Approach, Key Result, and Code / Resources.',
  marketSnapshot: 'Live summary of top hiring cities, work modes, and mentioned technologies across open jobs.',
  offlineReady: 'Full article Markdown is cached locally on your device so you can read it offline.',
  todaySignals: 'Counts all live news stories, community discussions, and official blog posts collected today.',
  todayPapers: 'New AI and ML preprints fetched from arXiv and Hugging Face Daily Papers.',
};
