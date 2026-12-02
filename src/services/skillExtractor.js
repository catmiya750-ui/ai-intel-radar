import { SKILL_TAXONOMY } from '../data/skillTaxonomy';

const BOUNDARY_START = '(?:^|[\\s,;/()\\[\\]{}|•·:!?\'"])';
const BOUNDARY_END = '(?:$|[\\s,;/()\\[\\]{}|•·:!?\'".])';

const COMPILED_SKILL_MATCHERS = SKILL_TAXONOMY.map((skill) => {
  const regexes = skill.aliases.map((alias) => {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // For short 1-2 char tokens like "go", "py", "ts", "js", "r", require strict non-word boundaries
    return new RegExp(`${BOUNDARY_START}${escaped}${BOUNDARY_END}`, 'i');
  });
  return {
    id: skill.id,
    regexes,
  };
});

/**
 * Extracts deduplicated normalized skill IDs from arbitrary text
 * (job titles, job descriptions, article titles, Markdown bodies).
 */
export function extractSkillsFromText(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const padded = ` ${text} `;
  const found = [];

  for (const entry of COMPILED_SKILL_MATCHERS) {
    if (entry.regexes.some((re) => re.test(padded))) {
      found.push(entry.id);
    }
  }

  return Array.from(new Set(found));
}
