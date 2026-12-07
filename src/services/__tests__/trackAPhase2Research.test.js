import { describe, expect, it } from 'vitest';
import {
  extractArxivId,
  normalizeArxivAtomXml,
  normalizeDoi,
  normalizeOpenAlexWork,
  normalizeSemanticScholarPaper,
  reconstructOpenAlexAbstract,
} from '../../lib/research/normalize';
import { dedupeResearchItems } from '../../lib/research/dedupe';
import { rankResearchItems } from '../../lib/research/rank';
import { isAllowedOaFulltextUrl } from '../../../worker/research/fulltext';

describe('Research normalizers', () => {
  it('normalizes DOIs, arXiv IDs, and OpenAlex inverted abstracts', () => {
    expect(normalizeDoi('https://doi.org/10.1000/XYZ')).toBe('10.1000/xyz');
    expect(extractArxivId('https://arxiv.org/abs/2501.01234v2')).toBe('2501.01234');
    expect(
      reconstructOpenAlexAbstract({ Retrieval: [0], augmented: [1], generation: [2] })
    ).toBe('Retrieval augmented generation');

    const oa = normalizeOpenAlexWork({
      id: 'https://openalex.org/W1',
      doi: 'https://doi.org/10.1234/abc',
      display_name: 'RAG Systems',
      publication_year: 2025,
      type: 'article',
      open_access: { is_oa: true, oa_url: 'https://arxiv.org/pdf/2501.01234.pdf' },
      best_oa_location: { license: 'cc-by', pdf_url: 'https://arxiv.org/pdf/2501.01234.pdf' },
      cited_by_count: 42,
      authorships: [{ author: { display_name: 'Alice' } }],
    });
    expect(oa.id).toBe('doi:10.1234/abc');
    expect(oa.license).toBe('CC-BY');
    expect(oa.format).toBe('pdf');

    const s2 = normalizeSemanticScholarPaper({
      paperId: 'p1',
      title: 'RAG Systems',
      year: 2025,
      externalIds: { DOI: '10.1234/abc' },
      citationCount: 50,
      openAccessPdf: { url: 'https://arxiv.org/pdf/2501.01234.pdf' },
    });
    expect(s2.id).toBe('doi:10.1234/abc');
    expect(s2.citations).toBe(50);
  });

  it('parses arXiv Atom XML entries into unified open-access items', () => {
    const xml = `<feed><entry>
      <id>http://arxiv.org/abs/2502.00001v1</id>
      <title>FlashChunk Attention</title>
      <summary>Fast long-context inference.</summary>
      <published>2025-02-01T00:00:00Z</published>
      <author><name>Bob</name></author>
    </entry></feed>`;
    const items = normalizeArxivAtomXml(xml);
    expect(items.length).toBe(1);
    expect(items[0].arxivId).toBe('2502.00001');
    expect(items[0].license).toBe('arXiv');
    expect(items[0].format).toBe('html');
    expect(items[0].fullTextUrl).toBe('https://arxiv.org/html/2502.00001');
  });
});

describe('Research deduplication & ranking', () => {
  it('merges duplicates by DOI and prefers HTML format + highest citations', () => {
    const merged = dedupeResearchItems([
      {
        id: 'doi:10.1/a',
        doi: '10.1/a',
        title: 'Paper A',
        source: 'openalex',
        format: 'pdf',
        fullTextUrl: 'https://example.com/a.pdf',
        isOpenAccess: true,
        citations: 10,
        year: 2025,
      },
      {
        id: 'doi:10.1/a',
        doi: '10.1/a',
        title: 'Paper A',
        source: 'arxiv',
        format: 'html',
        fullTextUrl: 'https://arxiv.org/html/2501.00001',
        isOpenAccess: true,
        citations: 25,
        year: 2025,
      },
    ]);
    expect(merged.length).toBe(1);
    expect(merged[0].format).toBe('html');
    expect(merged[0].citations).toBe(25);
    expect(merged[0].sources).toEqual(['openalex', 'arxiv']);

    const ranked = rankResearchItems(
      [
        { id: '1', title: 'Unrelated Note', year: 2018, citations: 0, isOpenAccess: false },
        {
          id: '2',
          title: 'RAG Evaluation Benchmarks',
          year: 2026,
          citations: 100,
          isOpenAccess: true,
          fullTextUrl: 'https://arxiv.org/html/1',
        },
      ],
      'RAG evaluation',
      2026
    );
    expect(ranked[0].id).toBe('2');
  });
});

describe('Worker open-access fulltext allowlist', () => {
  it('allows trusted OA hosts and blocks non-allowlisted or HTTP hosts', () => {
    expect(isAllowedOaFulltextUrl('https://arxiv.org/html/2501.01234')).toBe(true);
    expect(isAllowedOaFulltextUrl('https://raw.githubusercontent.com/org/repo/main/README.md')).toBe(true);
    expect(isAllowedOaFulltextUrl('http://arxiv.org/html/2501.01234')).toBe(false);
    expect(isAllowedOaFulltextUrl('https://paywalled-journal.example.com/article')).toBe(false);
  });
});
