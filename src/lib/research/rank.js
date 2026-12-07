export function rankResearchItems(items = [], query = '', nowYear = new Date().getFullYear()) {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  return [...items]
    .map((item) => {
      const titleLower = (item.title || '').toLowerCase();
      const absLower = (item.abstract || '').toLowerCase();

      let relevance = 0;
      if (tokens.length > 0) {
        let titleHits = 0;
        let absHits = 0;
        for (const tok of tokens) {
          if (titleLower.includes(tok)) titleHits += 1;
          else if (absLower.includes(tok)) absHits += 1;
        }
        relevance = Math.min(
          50,
          Math.round(((titleHits * 2 + absHits) / (tokens.length * 2)) * 50)
        );
      } else {
        relevance = 25;
      }

      const oaBonus = item.isOpenAccess && item.fullTextUrl ? 15 : 0;
      const age = item.year ? Math.max(0, nowYear - item.year) : 5;
      const recency = age <= 1 ? 15 : age <= 3 ? 10 : age <= 6 ? 5 : 0;
      const citationScore = Math.min(
        20,
        Math.round(Math.log10((item.citations || 0) + 1) * 6)
      );

      const score = relevance + oaBonus + recency + citationScore;
      return { ...item, relevanceScore: score };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
}
