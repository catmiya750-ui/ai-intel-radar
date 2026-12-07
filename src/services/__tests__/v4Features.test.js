import { describe, expect, it } from 'vitest';
import { extractMentionedCompanies, getCompanyMeta } from '../../utils/companyMatcher';
import { findGithubRepoUrls, generatePaperBreakdown, isResearchPaperItem } from '../../utils/paperHelpers';
import { computeMarketSnapshot } from '../../components/MarketTab';

describe('Company Intel Matcher', () => {
  it('extracts recognized companies and resolves metadata', () => {
    const hits = extractMentionedCompanies('OpenAI and NVIDIA partner with Razorpay on inference.', 3);
    expect(hits).toContain('OpenAI');
    expect(hits).toContain('NVIDIA');
    expect(hits).toContain('Razorpay');

    const meta = getCompanyMeta('OpenAI');
    expect(meta.name).toBe('OpenAI');
    expect(meta.tag).toContain('AI Lab');
  });
});

describe('Research Paper Code Finder & Breakdown', () => {
  it('detects GitHub repository URLs and generates deterministic 4-part breakdown', async () => {
    const abstract =
      'Large language models struggle with long-context latency. We propose FlashChunk to compress KV caches. Experiments achieve 2.4x speedup on benchmarks. Code is at https://github.com/example/flashchunk.';
    const repos = findGithubRepoUrls(abstract);
    expect(repos).toEqual(['https://github.com/example/flashchunk']);

    expect(isResearchPaperItem({ url: 'https://arxiv.org/abs/2601.12345' })).toBe(true);

    const breakdown = await generatePaperBreakdown({
      paper: {
        title: 'FlashChunk',
        url: 'https://arxiv.org/abs/2601.12345',
        abstract,
      },
      settings: { aiProvider: 'free' },
    });
    expect(breakdown.problem).toBeTruthy();
    expect(breakdown.approach).toBeTruthy();
    expect(breakdown.keyResult).toBeTruthy();
    expect(breakdown.resources).toContain('https://github.com/example/flashchunk');
  });
});

describe('Market-Wide Hiring Snapshot', () => {
  it('computes top cities, work mode percentages, and mentioned tech counts', () => {
    const snap = computeMarketSnapshot([
      {
        title: 'Senior Python & Kubernetes Engineer',
        city: 'Bengaluru',
        workMode: 'Hybrid',
      },
      {
        title: 'AI Engineer (PyTorch, Python)',
        city: 'Remote',
        workMode: 'Remote',
      },
    ]);
    expect(snap.total).toBe(2);
    expect(snap.remotePct).toBe(50);
    expect(snap.hybridPct).toBe(50);
    expect(snap.topTech[0].name).toBe('Python');
    expect(snap.topTech[0].count).toBe(2);
  });
});
