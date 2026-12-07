import { describe, expect, it } from 'vitest';
import {
  buildDeterministicBriefMarkdown,
  compileBriefingInputs,
} from '../briefingGenerator';
import {
  answerQuestionFromText,
  extractTopRelevantSentences,
} from '../readerQa';
import { getAllSeenJobIds, markJobsAsSeen } from '../articlesDB';

describe('Briefing Generator', () => {
  it('compiles top news, watchlist matches, papers, and <24h jobs deterministically', () => {
    const nowMs = Date.UTC(2026, 11, 7, 12, 0, 0);
    const inputs = compileBriefingInputs({
      articles: [
        {
          id: 'a1',
          title: 'NVIDIA announces new inference chip',
          url: 'https://example.com/nvidia',
          publisher: 'TechCrunch',
          publishedAt: new Date(nowMs - 2 * 3600 * 1000).toISOString(),
          scores: { trending: 95 },
        },
      ],
      papers: [
        {
          id: 'p1',
          title: 'Efficient Speculative Decoding',
          url: 'https://arxiv.org/abs/2601.00001',
          source: 'arXiv',
        },
      ],
      jobs: [
        {
          id: 'j1',
          companyName: 'Razorpay',
          title: 'Staff Data Engineer',
          city: 'Bengaluru',
          applyUrl: 'https://example.com/job',
          updatedAt: new Date(nowMs - 3 * 3600 * 1000).toISOString(),
        },
      ],
      watchlist: ['NVIDIA'],
      period: 'today',
      nowMs,
    });

    expect(inputs.topNews.length).toBe(1);
    expect(inputs.watchlistMatches.length).toBe(1);
    expect(inputs.freshJobsCount).toBe(1);

    const md = buildDeterministicBriefMarkdown(inputs, 'today');
    expect(md).toContain('# Nous Daily Intelligence Brief');
    expect(md).toContain('NVIDIA announces new inference chip');
    expect(md).toContain('Efficient Speculative Decoding');
    expect(md).toContain('**1** new roles posted in the last 24 hours');
  });
});

describe('Grounded Reader Q&A', () => {
  const sampleText =
    'Nous uses IndexedDB and localStorage for local-first storage. Latency dropped by 42% using batching. No external paid servers are required.';

  it('extracts relevant sentences offline and returns fallback when not in text', async () => {
    const hits = extractTopRelevantSentences('latency batching numbers', sampleText, 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toContain('42%');

    const missing = await answerQuestionFromText({
      question: 'What is the CEO favorite color?',
      text: sampleText,
      settings: { aiProvider: 'free' },
    });
    expect(missing.answer).toBe('Not mentioned in this article.');
  });
});

describe('Seen Jobs IndexedDB tracking', () => {
  it('stores seen job IDs and prunes entries older than 30 days', async () => {
    const t0 = Date.UTC(2026, 0, 1);
    await markJobsAsSeen(['job-old'], t0);

    const t31 = t0 + 31 * 24 * 3600 * 1000;
    await markJobsAsSeen(['job-fresh'], t31);
    const active = await getAllSeenJobIds(t31);

    expect(active.has('job-fresh')).toBe(true);
    expect(active.has('job-old')).toBe(false);
  });
});
