import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  normalizeArxivAtomXml,
  normalizeCoreWork,
  normalizeDoajArticle,
  normalizeEuropePmcResult,
  normalizeGithubRepo,
  normalizeOpenAlexWork,
  normalizeOpenLibraryDoc,
  normalizeSemanticScholarPaper,
  normalizeZenodoRecord,
} from '../src/lib/research/normalize.js';
import { dedupeResearchItems } from '../src/lib/research/dedupe.js';
import { rankResearchItems } from '../src/lib/research/rank.js';
import { exportPaperNotesMarkdown } from '../src/lib/research/notesExporter.js';
import workerDefault, {
  buildCorsHeaders,
  isAllowedOrigin,
  isAllowedReaderUrl,
  isPrivateOrBlockedHost,
  resetRateLimitStore,
} from '../worker/index.js';
import {
  isAllowedOaFulltextUrl,
  OA_FULLTEXT_ALLOWED_HOSTS,
} from '../worker/research/fulltext.js';
import { handleResearchSearch } from '../worker/research/search.js';
import { answerQuestionFromText } from '../src/services/readerQa.js';
import {
  buildDeterministicBriefMarkdown,
  compileBriefingInputs,
} from '../src/services/briefingGenerator.js';
import { importSettingsBackupAsync } from '../src/utils/settingsStorage.js';
import {
  getAllHighlights,
  getAllResearchPapers,
} from '../src/services/articlesDB.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('1. Full Research Library Pipeline (all 9 sources, dedupe, rank, notes)', () => {
  it('normalizes all 9 open-access research sources consistently', () => {
    const openalex = normalizeOpenAlexWork({
      id: 'https://openalex.org/W1',
      doi: 'https://doi.org/10.1000/oa1',
      display_name: 'OpenAlex Paper',
      publication_year: 2025,
      cited_by_count: 12,
      open_access: { is_oa: true, oa_url: 'https://example.org/oa1.pdf' },
      best_oa_location: { license: 'cc-by', pdf_url: 'https://example.org/oa1.pdf', landing_page_url: 'https://doi.org/10.1000/oa1' },
      authorships: [{ author: { display_name: 'Author A' } }],
      abstract_inverted_index: { Fast: [0], attention: [1] },
    });
    const arxiv = normalizeArxivAtomXml(`
      <feed><entry>
        <id>http://arxiv.org/abs/2501.00001v1</id>
        <title>arXiv Preprint</title>
        <summary>Preprint summary.</summary>
        <published>2025-01-05T00:00:00Z</published>
        <author><name>Author B</name></author>
      </entry></feed>
    `)[0];
    const s2 = normalizeSemanticScholarPaper({
      paperId: 's2-1',
      title: 'S2 Paper',
      year: 2024,
      citationCount: 8,
      isOpenAccess: true,
      openAccessPdf: { url: 'https://example.org/s2.pdf' },
      externalIds: { DOI: '10.1000/s2' },
      authors: [{ name: 'Author C' }],
    });
    const epmc = normalizeEuropePmcResult({
      id: '1001',
      pmcid: 'PMC1001',
      doi: '10.1000/epmc',
      title: 'Europe PMC Paper',
      pubYear: '2024',
      isOpenAccess: 'Y',
    });
    const doaj = normalizeDoajArticle({
      id: 'doaj-1',
      bibjson: {
        title: 'DOAJ Paper',
        year: '2024',
        identifier: [{ type: 'doi', id: '10.1000/doaj' }],
        link: [{ type: 'fulltext', url: 'https://doaj.org/full.pdf' }],
        license: [{ type: 'CC-BY' }],
      },
    });
    const core = normalizeCoreWork({
      id: 'core-1',
      title: 'CORE Thesis',
      yearPublished: 2023,
      documentType: 'thesis',
      downloadUrl: 'https://core.ac.uk/download/pdf/1.pdf',
    });
    const openlib = normalizeOpenLibraryDoc({
      key: '/works/OL1W',
      title: 'Open Library Book',
      first_publish_year: 2020,
      ia: ['openbook1'],
    });
    const zenodo = normalizeZenodoRecord({
      id: 55,
      doi: '10.5281/zenodo.55',
      metadata: { title: 'Zenodo Dataset', resource_type: { type: 'dataset' }, publication_date: '2024-05-01' },
    });
    const github = normalizeGithubRepo({
      id: 77,
      full_name: 'org/repo',
      stargazers_count: 500,
      license: { spdx_id: 'MIT' },
      html_url: 'https://github.com/org/repo',
    });

    const all = [openalex, arxiv, s2, epmc, doaj, core, openlib, zenodo, github];
    expect(all).toHaveLength(9);
    for (const item of all) {
      expect(item.id).toBeTruthy();
      expect(item.title).toBeTruthy();
      expect(item.source).toBeTruthy();
      expect(item.type).toBeTruthy();
    }
    expect(core.type).toBe('thesis');
    expect(openlib.type).toBe('book');
    expect(zenodo.type).toBe('dataset');
    expect(github.type).toBe('code');
  });

  it('deduplicates by DOI and title while preferring HTML open-access fulltext & valid license', () => {
    const pdfVersion = {
      id: 's2:1',
      doi: '10.1000/dup',
      title: 'Unified Agents',
      authors: ['Alice'],
      year: 2025,
      source: 'semanticscholar',
      format: 'pdf',
      fullTextUrl: 'https://example.org/paper.pdf',
      license: 'Unknown',
      citations: 5,
      isOpenAccess: true,
    };
    const htmlVersion = {
      id: 'epmc:1',
      doi: '10.1000/dup',
      title: 'Unified Agents',
      authors: ['Alice', 'Bob'],
      year: 2025,
      source: 'europepmc',
      format: 'html',
      fullTextUrl: 'https://europepmc.org/article/PMC/1',
      license: 'CC-BY',
      citations: 12,
      isOpenAccess: true,
    };
    const titleDup = {
      id: 'oa:1',
      doi: null,
      title: 'Title Only Match!',
      authors: ['Carol'],
      year: 2024,
      source: 'openalex',
      format: 'none',
      fullTextUrl: '',
      license: 'Unknown',
      citations: 2,
      isOpenAccess: false,
    };
    const titleDupWithOa = {
      id: 'doaj:1',
      doi: null,
      title: 'Title Only Match',
      authors: ['Carol'],
      year: 2024,
      source: 'doaj',
      format: 'html',
      fullTextUrl: 'https://doaj.org/article/1',
      license: 'CC-BY-4.0',
      citations: 3,
      isOpenAccess: true,
    };

    const merged = dedupeResearchItems([pdfVersion, htmlVersion, titleDup, titleDupWithOa]);
    expect(merged).toHaveLength(2);
    expect(merged[0].format).toBe('html');
    expect(merged[0].fullTextUrl).toBe('https://europepmc.org/article/PMC/1');
    expect(merged[0].license).toBe('CC-BY');
    expect(merged[0].sources).toEqual(['semanticscholar', 'europepmc']);
    expect(merged[1].fullTextUrl).toBe('https://doaj.org/article/1');
    expect(merged[1].license).toBe('CC-BY-4.0');
  });

  it('ranks relevant recent OA items higher and exports multi-highlight study notes', () => {
    const ranked = rankResearchItems(
      [
        {
          id: 'old',
          title: 'Unrelated Study',
          abstract: 'Legacy approach.',
          year: 2015,
          isOpenAccess: false,
          fullTextUrl: '',
          citations: 2,
        },
        {
          id: 'top',
          title: 'Speculative Decoding for LLMs',
          abstract: 'Achieves 2.5x throughput.',
          year: 2025,
          isOpenAccess: true,
          fullTextUrl: 'https://arxiv.org/html/2501.00001',
          citations: 120,
        },
      ],
      'speculative decoding',
      2025
    );
    expect(ranked[0].id).toBe('top');
    expect(ranked[0].relevanceScore).toBeGreaterThan(ranked[1].relevanceScore);

    const md = exportPaperNotesMarkdown(
      { title: 'Speculative Decoding', authors: ['A. Researcher'], year: 2025, license: 'arXiv' },
      [
        { id: '1', color: 'cyan', text: 'Draft model proposes k tokens.', note: 'Core loop' },
        { id: '2', color: 'green', text: 'Exact distribution preserved.', note: 'Lossless' },
      ]
    );
    expect(md).toContain('## Highlights & Notes (2)');
    expect(md).toContain('> [CYAN] Draft model proposes k tokens.');
    expect(md).toContain('- **Note:** Core loop');
    expect(md).toContain('> [GREEN] Exact distribution preserved.');
  });
});

describe('2. Cloudflare Worker Security, CORS & Partial-Failure Handling', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enforces dynamic Origin CORS (Vary: Origin, 403 on unauthorized origins, never *)', async () => {
    const okReq = new Request('https://nous.example.workers.dev/api/research/search?q=rag', {
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(isAllowedOrigin(okReq)).toBe(true);
    const okHeaders = buildCorsHeaders(okReq, 'GET, OPTIONS');
    expect(okHeaders['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    expect(okHeaders['Vary']).toBe('Origin');
    expect(okHeaders['Access-Control-Allow-Origin']).not.toBe('*');

    const badReq = new Request('https://nous.example.workers.dev/api/research/search?q=rag', {
      headers: { Origin: 'https://evil.example.com' },
    });
    const res = await workerDefault.fetch(badReq, {});
    expect(res.status).toBe(403);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(res.headers.get('Vary')).toBe('Origin');
  });

  it('blocks private/SSRF hosts and non-allowlisted fulltext domains', () => {
    for (const host of ['localhost', '127.0.0.1', '10.0.0.1', '192.168.1.1', '169.254.169.254']) {
      expect(isPrivateOrBlockedHost(host)).toBe(true);
    }
    expect(isAllowedReaderUrl('http://arxiv.org/abs/2401.00001')).toBe(false);
    expect(isAllowedReaderUrl('https://169.254.169.254/latest')).toBe(false);

    for (const allowed of ['arxiv.org', 'europepmc.org', 'doaj.org', 'openlibrary.org', 'zenodo.org', 'github.com']) {
      expect(OA_FULLTEXT_ALLOWED_HOSTS).toContain(allowed);
      expect(isAllowedOaFulltextUrl(`https://${allowed}/doc`, isPrivateOrBlockedHost)).toBe(true);
    }
    expect(isAllowedOaFulltextUrl('https://untrusted-pirate.example/doc', isPrivateOrBlockedHost)).toBe(false);
  });

  it('returns surviving results and sourcesFailed[] when an upstream source returns 500 or errors', async () => {
    const mockFetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('api.openalex.org')) {
        return new Response('Internal Server Error', { status: 500 });
      }
      if (u.includes('export.arxiv.org')) {
        return new Response(
          `<feed><entry><id>http://arxiv.org/abs/2501.12345v1</id><title>Surviving arXiv Paper</title><summary>Works cleanly.</summary><published>2025-01-10T00:00:00Z</published><author><name>Jane</name></author></entry></feed>`,
          { status: 200, headers: { 'Content-Type': 'application/atom+xml' } }
        );
      }
      if (u.includes('api.semanticscholar.org')) {
        throw new Error('Network timeout');
      }
      return new Response(JSON.stringify({ resultList: { result: [] }, results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', mockFetch);

    const req = new Request('https://nous.example.workers.dev/api/research/search?q=agents&oa=true');
    const res = await handleResearchSearch(req, { Vary: 'Origin' }, {});
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.results.length).toBeGreaterThanOrEqual(1);
    expect(data.results[0].title).toBe('Surviving arXiv Paper');
    expect(data.sourcesFailed).toContain('openalex');
    expect(data.sourcesFailed).toContain('semanticscholar');
  });
});

describe('3. Reader Q&A, Briefings & Backup Round-Trip', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('answers grounded reader questions or returns "Not mentioned in this article."', async () => {
    const text =
      'FlashAttention-3 uses asynchronous tensor cores and FP8 block quantization to reach 740 TFLOPS on H100 GPUs. It avoids materializing the full attention matrix in HBM.';

    const hit = await answerQuestionFromText({
      question: 'What quantization and GPU does FlashAttention-3 use?',
      title: 'FlashAttention-3',
      text,
      settings: { aiProvider: 'free' },
    });
    expect(hit.usedAi).toBe(false);
    expect(hit.answer).toContain('FP8 block quantization');

    const miss = await answerQuestionFromText({
      question: 'What is the quarterly revenue of Acme Corp?',
      title: 'FlashAttention-3',
      text,
      settings: { aiProvider: 'free' },
    });
    expect(miss.answer).toBe('Not mentioned in this article.');
  });

  it('compiles daily/weekly briefings cleanly for empty feeds, watchlist hits, and <24h jobs', () => {
    const emptyInputs = compileBriefingInputs({ articles: [], papers: [], jobs: [], watchlist: [] });
    const emptyMd = buildDeterministicBriefMarkdown(emptyInputs, 'today');
    expect(emptyMd).toContain('# Nous Daily Intelligence Brief');
    expect(emptyMd).toContain('No synced stories yet');

    const now = Date.now();
    const richInputs = compileBriefingInputs({
      articles: [
        {
          id: 'a1',
          title: 'Anthropic releases new reasoning benchmark',
          url: 'https://anthropic.com/news',
          publisher: 'Anthropic',
          publishedAt: new Date(now - 2 * 3600 * 1000).toISOString(),
          scores: { trending: 92 },
        },
      ],
      papers: [{ id: 'p1', title: 'Eval Paper', url: 'https://arxiv.org/abs/2501.00001' }],
      jobs: [
        {
          id: 'j1',
          title: 'ML Engineer at Anthropic',
          company: 'Anthropic',
          location: 'San Francisco',
          url: 'https://anthropic.com/jobs/1',
          updatedAt: new Date(now - 3 * 3600 * 1000).toISOString(),
        },
      ],
      watchlist: ['Anthropic'],
      period: 'week',
      nowMs: now,
    });
    expect(richInputs.freshJobsCount).toBe(1);
    expect(richInputs.watchlistMatches.length).toBeGreaterThanOrEqual(1);
    const weekMd = buildDeterministicBriefMarkdown(richInputs, 'week');
    expect(weekMd).toContain('# Nous Weekly Intelligence Brief');
    expect(weekMd).toContain('Anthropic releases new reasoning benchmark');
    expect(weekMd).toContain('**1** new roles posted in the last 24 hours.');
    expect(weekMd).toContain('[Anthropic — ML Engineer at Anthropic](https://anthropic.com/jobs/1)');
  });

  it('round-trips backup JSON including settings, watchlists, bookmarks, savedJobViews, researchPapers & highlights', async () => {
    const backupPayload = {
      uiPreferences: { theme: 'editorial-paper' },
      watchlist: ['OpenAI', 'RAG'],
      bookmarks: [{ url: 'https://openai.com/index', title: 'OpenAI Post', highlights: ['Key quote'] }],
      savedJobViews: [{ id: 'v1', name: 'Remote AI', role: 'AI / ML' }],
      researchPapers: [
        { id: 'arxiv:2501.00001', title: 'Test OA Paper', progress: 45, tags: ['RAG'] },
      ],
      highlights: [
        { id: 'hl-1', paperId: 'arxiv:2501.00001', color: 'cyan', text: 'Important span', note: 'Verify' },
      ],
    };

    const result = await importSettingsBackupAsync(JSON.stringify(backupPayload));
    expect(result.settings.uiPreferences.theme).toBe('editorial-paper');
    expect(result.watchlist).toEqual(['OpenAI', 'RAG']);
    expect(result.bookmarks).toHaveLength(1);
    expect(result.savedJobViews).toHaveLength(1);
    expect(result.researchPapersCount).toBe(1);
    expect(result.highlightsCount).toBe(1);

    const storedPapers = await getAllResearchPapers();
    const storedHighlights = await getAllHighlights();
    expect(storedPapers.some((p) => p.id === 'arxiv:2501.00001' && p.progress === 45)).toBe(true);
    expect(storedHighlights.some((h) => h.id === 'hl-1' && h.note === 'Verify')).toBe(true);
  });
});
