import { describe, expect, it } from 'vitest';
import { extractSkillsFromText } from '../skillExtractor';
import {
  analyzeMarketSkillStats,
  calculateJobMatch,
  calculateRoleReadiness,
  getTopGapSkills,
} from '../gapAnalyzer';
import { scoreAndRankArticles } from '../articleRanker';

describe('skillExtractor', () => {
  it('matches symbols like C++, C#, .NET, Node.js, and CI/CD reliably', () => {
    const text = 'Looking for a backend engineer fluent in C++, C#, .NET, Node.js, and CI/CD pipelines.';
    const extracted = extractSkillsFromText(text);
    expect(extracted).toContain('cpp');
    expect(extracted).toContain('csharp');
    expect(extracted).toContain('dotnet');
    expect(extracted).toContain('nodejs');
    expect(extracted).toContain('cicd');
  });

  it('does not false-match short tokens like R or Go inside React or Google', () => {
    const extracted = extractSkillsFromText('Building React components at Google with TypeScript.');
    expect(extracted).toContain('react');
    expect(extracted).toContain('typescript');
    expect(extracted).not.toContain('go');
    expect(extracted).not.toContain('r');
  });
});

describe('gapAnalyzer', () => {
  const sampleJobs = [
    {
      id: 'j1',
      title: 'Senior AI Engineer',
      description: 'Need Python, PyTorch, RAG, and Kubernetes.',
      requiredSkills: ['python', 'pytorch', 'rag', 'kubernetes'],
    },
    {
      id: 'j2',
      title: 'AI Engineer',
      description: 'Need Python, RAG, and Docker.',
      requiredSkills: ['python', 'rag', 'docker'],
    },
  ];

  it('computes demand, cold-start isBaselineWeek momentum, normalizedGap, and priorityScore', () => {
    const nowMs = Date.UTC(2026, 5, 15);
    const articles = [
      {
        id: 'a1',
        title: 'RAG evaluation in production',
        description: 'Building reliable RAG systems.',
        publishedAt: new Date(nowMs - 2 * 24 * 3600 * 1000).toISOString(),
      },
      {
        id: 'a2',
        title: 'RAG retrieval patterns',
        description: 'RAG chunking',
        publishedAt: new Date(nowMs - 1 * 24 * 3600 * 1000).toISOString(),
      },
    ];

    const res = analyzeMarketSkillStats({
      jobs: sampleJobs,
      targetProfile: { targetRole: 'AI Engineer' },
      demandSnapshots: [],
      articles,
      userSkills: [{ id: 'python', name: 'Python', level: 3, targetLevel: 4 }],
      learningLogs: [],
      nowMs,
    });

    expect(res.isBaselineWeek).toBe(true);
    expect(res.totalTargetJobs).toBe(2);

    const rag = res.stats.find((s) => s.skillId === 'rag');
    expect(rag.demand).toBe(100);
    expect(rag.momentum).toBeGreaterThan(0);
    expect(rag.normalizedGap).toBe(100);
    expect(rag.risingUnlogged).toBe(true);
    expect(rag.priorityScore).toBeGreaterThan(50);

    const topGaps = getTopGapSkills(res.stats, { targetRole: 'AI Engineer' }, 5);
    expect(topGaps.length).toBeGreaterThan(0);
    expect(topGaps[0].skillId).toBe('rag');

    const readiness = calculateRoleReadiness(
      [{ id: 'python', name: 'Python', level: 3, targetLevel: 4 }],
      res.stats
    );
    expect(readiness).toBeGreaterThan(0);
    expect(readiness).toBeLessThan(100);
  });

  it('computes per-job matched and missing skills in calculateJobMatch', () => {
    const match = calculateJobMatch(
      [{ id: 'python', name: 'Python', level: 3, targetLevel: 3 }],
      sampleJobs[0]
    );
    expect(match.matchPercent).toBe(25);
    expect(match.matchedSkills).toEqual(['python']);
    expect(match.missingSkills).toContain('pytorch');
    expect(match.missingSkills).toContain('rag');
  });
});

describe('articleRanker personalFit boost', () => {
  it('boosts articles matching gapSkillIds', () => {
    const nowMs = Date.now();
    const baseArticle = {
      id: 'art-1',
      title: 'Deep dive into RAG and Kubernetes',
      description: 'Production RAG on Kubernetes',
      source: 'hackernews',
      publishedAt: new Date(nowMs - 3600 * 1000).toISOString(),
      engagement: { score: 20, comments: 5 },
    };
    const [withoutGap] = scoreAndRankArticles([baseArticle], { nowMs, gapSkillIds: [] });
    const [withGap] = scoreAndRankArticles([baseArticle], { nowMs, gapSkillIds: ['rag', 'kubernetes'] });

    expect(withoutGap.scores.personalFit).toBe(0);
    expect(withGap.scores.personalFit).toBe(15);
    expect(withGap.scores.trending).toBeGreaterThan(withoutGap.scores.trending);
  });
});
