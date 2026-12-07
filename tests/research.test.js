import { describe, expect, it } from 'vitest';
import {
  normalizeEuropePmcResult,
  normalizeDoajArticle,
  normalizeOpenLibraryDoc,
  normalizeZenodoRecord,
  normalizeGithubRepo,
} from '../src/lib/research/normalize.js';
import { dedupeResearchItems } from '../src/lib/research/dedupe.js';
import { exportPaperNotesMarkdown } from '../src/lib/research/notesExporter.js';

describe('Phase 3 Research Library normalizers', () => {
  it('normalizes Europe PMC open-access record', () => {
    const item = normalizeEuropePmcResult({
      id: '38000001',
      pmcid: 'PMC10700001',
      doi: '10.1000/epmc.1',
      title: 'Clinical LLM Evaluation',
      authorString: 'Alice Smith, Bob Lee',
      pubYear: '2024',
      abstractText: '<p>Evaluates clinical reasoning.</p>',
      isOpenAccess: 'Y',
      citedByCount: 14,
    });

    expect(item.id).toBe('doi:10.1000/epmc.1');
    expect(item.source).toBe('europepmc');
    expect(item.type).toBe('paper');
    expect(item.isOpenAccess).toBe(true);
    expect(item.fullTextUrl).toBe('https://europepmc.org/article/PMC/10700001');
    expect(item.format).toBe('html');
    expect(item.authors).toEqual(['Alice Smith', 'Bob Lee']);
    expect(item.abstract).toBe('Evaluates clinical reasoning.');
    expect(item.citations).toBe(14);
  });

  it('normalizes DOAJ open-access journal article', () => {
    const item = normalizeDoajArticle({
      id: 'doaj-123',
      bibjson: {
        title: 'Open Benchmark Suites',
        year: '2025',
        abstract: 'Reproducible benchmarks.',
        author: [{ name: 'Jane Doe' }],
        identifier: [{ type: 'doi', id: '10.5555/doaj.99' }],
        link: [{ type: 'fulltext', url: 'https://journal.example.org/paper.pdf' }],
        license: [{ type: 'CC BY 4.0' }],
      },
    });

    expect(item.id).toBe('doi:10.5555/doaj.99');
    expect(item.source).toBe('doaj');
    expect(item.license).toBe('CC BY 4.0');
    expect(item.format).toBe('pdf');
    expect(item.pdfUrl).toBe('https://journal.example.org/paper.pdf');
    expect(item.isOpenAccess).toBe(true);
  });

  it('normalizes Open Library book record', () => {
    const item = normalizeOpenLibraryDoc({
      key: '/works/OL12345W',
      title: 'Foundations of Distributed Systems',
      author_name: ['Martin Kleppmann'],
      first_publish_year: 2017,
      ia: ['distributedsystems00'],
      first_sentence: ['A practical guide to data-intensive systems.'],
    });

    expect(item.id).toBe('openlibrary:/works/OL12345W');
    expect(item.type).toBe('book');
    expect(item.source).toBe('openlibrary');
    expect(item.isOpenAccess).toBe(true);
    expect(item.fullTextUrl).toBe('https://archive.org/details/distributedsystems00');
    expect(item.landingUrl).toBe('https://openlibrary.org/works/OL12345W');
  });

  it('normalizes Zenodo dataset and software records', () => {
    const dataset = normalizeZenodoRecord({
      id: 998877,
      doi: '10.5281/zenodo.998877',
      links: { self_html: 'https://zenodo.org/records/998877' },
      files: [{ key: 'readme.pdf', links: { self: 'https://zenodo.org/records/998877/files/readme.pdf' } }],
      metadata: {
        title: 'Multilingual Eval Corpus',
        resource_type: { type: 'dataset' },
        creators: [{ name: 'Research Team' }],
        publication_date: '2024-06-15',
        description: '<p>Open corpus.</p>',
        license: { id: 'cc-by-4.0' },
        access_right: 'open',
      },
    });

    expect(dataset.type).toBe('dataset');
    expect(dataset.source).toBe('zenodo');
    expect(dataset.license).toBe('CC-BY-4.0');
    expect(dataset.format).toBe('pdf');
    expect(dataset.year).toBe(2024);
  });

  it('normalizes GitHub repository as code work', () => {
    const repo = normalizeGithubRepo({
      id: 42,
      full_name: 'vllm-project/vllm',
      owner: { login: 'vllm-project' },
      default_branch: 'main',
      pushed_at: '2025-02-01T00:00:00Z',
      description: 'High-throughput LLM serving engine',
      license: { spdx_id: 'Apache-2.0' },
      html_url: 'https://github.com/vllm-project/vllm',
      stargazers_count: 35000,
    });

    expect(repo.id).toBe('github:42');
    expect(repo.type).toBe('code');
    expect(repo.source).toBe('github');
    expect(repo.license).toBe('Apache-2.0');
    expect(repo.fullTextUrl).toBe('https://raw.githubusercontent.com/vllm-project/vllm/main/README.md');
    expect(repo.citations).toBe(35000);
  });

  it('deduplicates across expanded sources preferring HTML fulltext', () => {
    const doaj = normalizeDoajArticle({
      id: 'd1',
      bibjson: {
        title: 'Shared OA Paper',
        year: '2025',
        identifier: [{ type: 'doi', id: '10.1000/shared.1' }],
        link: [{ type: 'fulltext', url: 'https://example.org/shared.pdf' }],
      },
    });
    const epmc = normalizeEuropePmcResult({
      id: 'e1',
      pmcid: 'PMC999',
      doi: '10.1000/shared.1',
      title: 'Shared OA Paper',
      pubYear: '2025',
      abstractText: 'Longer Europe PMC abstract for better metadata.',
      isOpenAccess: 'Y',
      citedByCount: 5,
    });

    const merged = dedupeResearchItems([doaj, epmc]);
    expect(merged).toHaveLength(1);
    expect(merged[0].format).toBe('html');
    expect(merged[0].fullTextUrl).toBe('https://europepmc.org/article/PMC/999');
    expect(merged[0].sources).toEqual(['doaj', 'europepmc']);
  });
});

describe('notesExporter', () => {
  it('exports paper metadata, highlights, and study notes as Markdown', () => {
    const md = exportPaperNotesMarkdown(
      {
        title: 'FlashAttention-3',
        authors: ['Tri Dao', 'Jay Shah'],
        year: 2024,
        license: 'arXiv',
        doi: '10.48550/arXiv.2407.08608',
        landingUrl: 'https://arxiv.org/abs/2407.08608',
      },
      [
        {
          id: 'h1',
          color: 'cyan',
          text: 'Asynchronous tensor core execution overlaps GEMM and softmax.',
          note: 'Key speedup mechanism on Hopper GPUs.',
        },
        {
          id: 'h2',
          color: 'amber',
          text: 'FP8 block quantization reduces accuracy loss.',
          note: '',
        },
      ]
    );

    expect(md).toContain('# Study Notes: FlashAttention-3');
    expect(md).toContain('- **Authors:** Tri Dao, Jay Shah');
    expect(md).toContain('- **License:** arXiv');
    expect(md).toContain('## Highlights & Notes (2)');
    expect(md).toContain('> [CYAN] Asynchronous tensor core execution overlaps GEMM and softmax.');
    expect(md).toContain('- **Note:** Key speedup mechanism on Hopper GPUs.');
    expect(md).toContain('> [AMBER] FP8 block quantization reduces accuracy loss.');
  });
});
