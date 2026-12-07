import { describe, expect, it } from 'vitest';
import { getItemWatchlistHits, matchWatchlistTags } from '../../utils/watchlist';
import { buildSavedDigestMarkdown } from '../../components/SavedTab';

describe('Watchlist matching', () => {
  it('matches company and topic tags cleanly without partial-word false positives', () => {
    const watchlist = ['NVIDIA', 'Sarvam AI', 'Rust', 'AI Agents'];
    const hits = matchWatchlistTags(
      'Sarvam AI and NVIDIA announce new AI Agents runtime.',
      watchlist
    );
    expect(hits).toEqual(['NVIDIA', 'Sarvam AI', 'AI Agents']);

    const noFalseRust = matchWatchlistTags('Trustworthy systems in production', watchlist);
    expect(noFalseRust).not.toContain('Rust');
  });

  it('extracts watchlist hits across article and job fields', () => {
    const hits = getItemWatchlistHits(
      {
        companyName: 'Razorpay',
        title: 'Staff Backend Engineer (PySpark)',
      },
      ['Razorpay', 'PySpark', 'Go']
    );
    expect(hits).toEqual(['Razorpay', 'PySpark']);
  });
});

describe('Saved digest Markdown export', () => {
  it('bundles saved items, collections, and highlights into Markdown', () => {
    const md = buildSavedDigestMarkdown(
      [
        {
          id: '1',
          title: 'Scaling LLM Inference',
          url: 'https://example.com/llm',
          source: 'OpenAI',
          collection: 'Must Read',
          highlights: ['Batching reduces tail latency by 40%.'],
        },
      ],
      'Must Read'
    );
    expect(md).toContain('# Nous Saved Digest — Must Read');
    expect(md).toContain('Scaling LLM Inference');
    expect(md).toContain('> "Batching reduces tail latency by 40%."');
  });
});
