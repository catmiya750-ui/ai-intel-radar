import { SKILL_TAXONOMY } from '../data/skillTaxonomy';
import { extractSkillsFromText } from './skillExtractor';

const SEVEN_DAYS_MS = 7 * 24 * 3600 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000;

export function filterJobsForTargetProfile(jobs = [], targetProfile = {}) {
  const roleStr = (targetProfile?.targetRole || '').trim().toLowerCase();
  const roleTerms = roleStr
    .split(/[\s/,&-]+/)
    .filter((t) => t.length >= 2 && !['engineer', 'developer', 'senior'].includes(t));

  if (roleTerms.length === 0) return jobs;

  const roleMatched = jobs.filter((j) => {
    const title = (j.title || '').toLowerCase();
    return roleTerms.some((term) => title.includes(term));
  });

  return roleMatched.length >= 5 ? roleMatched : jobs;
}

function computeArticleMentionsBySkill(articles = [], nowMs = Date.now()) {
  const trailing7 = {};
  const prior23 = {};

  for (const art of articles) {
    const pubMs = Date.parse(art.publishedAt || art.collectedAt || '');
    if (Number.isNaN(pubMs)) continue;
    const age = nowMs - pubMs;
    if (age < 0 || age > THIRTY_DAYS_MS) continue;

    const skills = extractSkillsFromText(
      `${art.title || ''} ${art.description || ''} ${(art.keywords || []).join(' ')}`
    );
    const bucket = age <= SEVEN_DAYS_MS ? trailing7 : prior23;
    for (const sid of skills) {
      bucket[sid] = (bucket[sid] || 0) + 1;
    }
  }

  return { trailing7, prior23 };
}

export function analyzeMarketSkillStats({
  jobs = [],
  targetProfile = {},
  demandSnapshots = [],
  articles = [],
  userSkills = [],
  learningLogs = [],
  nowMs = Date.now(),
} = {}) {
  const targetJobs = filterJobsForTargetProfile(jobs, targetProfile);
  const totalTargetJobs = targetJobs.length;

  const jobCounts = {};
  for (const job of targetJobs) {
    const sids =
      Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0
        ? job.requiredSkills
        : extractSkillsFromText(
            `${job.title || ''} ${job.fullDescription || job.description || ''}`
          );
    for (const sid of sids) {
      jobCounts[sid] = (jobCounts[sid] || 0) + 1;
    }
  }

  // Earliest snapshot >= 7 days old
  const oldSnapshots = [...(demandSnapshots || [])]
    .filter((s) => {
      const ms = Date.parse(s.capturedAt || '');
      return !Number.isNaN(ms) && nowMs - ms >= SEVEN_DAYS_MS;
    })
    .sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt));

  const baselineSnapshot = oldSnapshots[0] || null;
  const isBaselineWeek = !baselineSnapshot;

  const { trailing7, prior23 } = computeArticleMentionsBySkill(articles, nowMs);

  const userSkillMap = new Map(userSkills.map((s) => [s.id, s]));
  const loggedSkillCounts = {};
  for (const log of learningLogs) {
    for (const sid of log.skillIds || []) {
      loggedSkillCounts[sid] = (loggedSkillCounts[sid] || 0) + 1;
    }
  }

  const stats = SKILL_TAXONOMY.map((skill) => {
    const jobsWithSkill = jobCounts[skill.id] || 0;
    const demand =
      totalTargetJobs > 0
        ? Math.min(100, Math.round((jobsWithSkill / totalTargetJobs) * 100))
        : 0;

    let momentum = 0;
    const recentMentions = trailing7[skill.id] || 0;
    const olderMentions = prior23[skill.id] || 0;

    if (baselineSnapshot && (baselineSnapshot.totalJobsScanned || 0) > 0) {
      const priorPct = Math.round(
        ((baselineSnapshot.counts?.[skill.id] || 0) /
          baselineSnapshot.totalJobsScanned) *
          100
      );
      momentum = Math.max(
        -100,
        Math.min(
          100,
          Math.round(((demand - priorPct) / Math.max(1, priorPct)) * 100)
        )
      );
    } else {
      // Cold-start fallback: trailing 7d vs prior 23d normalized weekly rate
      const priorWeeklyRate = olderMentions / 3.28;
      if (recentMentions > 0 || priorWeeklyRate > 0) {
        momentum = Math.max(
          -100,
          Math.min(
            100,
            Math.round(
              ((recentMentions - priorWeeklyRate) /
                Math.max(1, priorWeeklyRate)) *
                100
            )
          )
        );
      }
    }

    const userEntry = userSkillMap.get(skill.id);
    const currentLevel = userEntry ? Number(userEntry.level ?? 0) : 0;
    const targetLevel = userEntry ? Number(userEntry.targetLevel ?? 3) : 3;
    const normalizedGap = Math.max(
      0,
      Math.min(100, ((targetLevel - currentLevel) / 4) * 100)
    );

    const priorityScore = Math.round(
      demand * 0.5 + Math.max(0, momentum) * 0.2 + normalizedGap * 0.3
    );

    const risingUnlogged =
      (momentum > 10 || recentMentions >= 2) &&
      (loggedSkillCounts[skill.id] || 0) === 0;

    return {
      skillId: skill.id,
      name: skill.name,
      category: skill.category,
      jobsWithSkill,
      totalTargetJobs,
      demand,
      momentum,
      isBaselineWeek,
      currentLevel,
      targetLevel,
      normalizedGap,
      priorityScore,
      risingUnlogged,
      recentMentions,
      isTracked: Boolean(userEntry),
    };
  });

  return {
    stats,
    totalTargetJobs,
    isBaselineWeek,
  };
}

export function getTopGapSkills(
  marketSkillStats = [],
  targetProfile = {},
  limit = 5
) {
  const roleLabel = targetProfile?.targetRole || 'your target';
  return [...marketSkillStats]
    .filter((s) => s.targetLevel > s.currentLevel && (s.demand > 0 || s.isTracked))
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, limit)
    .map((s) => ({
      ...s,
      reason: s.isTracked
        ? `Appears in ${s.demand}% of ${roleLabel} jobs, and you are at level ${s.currentLevel} of ${s.targetLevel}.`
        : `Appears in ${s.demand}% of ${roleLabel} jobs, and it is not in My Skills yet.`,
    }));
}

export function calculateRoleReadiness(userSkills = [], marketSkillStats = []) {
  const top12 = [...marketSkillStats]
    .filter((s) => s.demand > 0)
    .sort((a, b) => b.demand - a.demand)
    .slice(0, 12);

  if (top12.length === 0) {
    if (userSkills.length === 0) return 0;
    const avg =
      userSkills.reduce(
        (acc, s) => acc + Math.min(1, (s.level ?? 0) / Math.max(1, s.targetLevel ?? 3)),
        0
      ) / userSkills.length;
    return Math.round(avg * 100);
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  for (const m of top12) {
    const w = Math.max(1, m.demand);
    const ratio = Math.min(1, m.currentLevel / Math.max(1, m.targetLevel));
    totalWeight += w;
    earnedWeight += w * ratio;
  }

  return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
}

export function calculateJobMatch(userSkills = [], job = {}) {
  const required =
    Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0
      ? job.requiredSkills
      : extractSkillsFromText(
          `${job.title || ''} ${job.fullDescription || job.description || ''}`
        );

  if (required.length === 0) {
    return {
      matchPercent: null,
      matchedSkills: [],
      missingSkills: [],
    };
  }

  const userMap = new Map(userSkills.map((s) => [s.id, s]));
  const matchedSkills = [];
  const missingSkills = [];

  for (const sid of required) {
    const userSkill = userMap.get(sid);
    if (userSkill && (userSkill.level ?? 0) >= 1) {
      matchedSkills.push(sid);
    } else {
      missingSkills.push(sid);
    }
  }

  const matchPercent = Math.round((matchedSkills.length / required.length) * 100);
  return {
    matchPercent,
    matchedSkills,
    missingSkills,
  };
}
