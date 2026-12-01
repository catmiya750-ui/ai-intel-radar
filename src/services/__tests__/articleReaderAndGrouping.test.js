import { describe, it, expect } from 'vitest';
import { extractArticleFromHtml } from '../../../worker/articleExtractor.js';
import { isAllowedReaderUrl } from '../../../worker/index.js';
import {
  classifyArticleSubject,
  groupArticlesBySubject,
  filterLast7DaysArticles,
  buildLocalWeeklySummary,
} from '../../utils/radarGrouping.js';

describe('Article Reader Extractor & SSRF Guard', () => {
  it('blocks private IPs, localhost, and non-HTTPS URLs', () => {
    expect(isAllowedReaderUrl('http://example.com/post')).toBe(false);
    expect(isAllowedReaderUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedReaderUrl('https://localhost:3000/post')).toBe(false);
    expect(isAllowedReaderUrl('https://127.0.0.1/post')).toBe(false);
    expect(isAllowedReaderUrl('https://192.168.0.1/post')).toBe(false);
    expect(isAllowedReaderUrl('https://example.com/post')).toBe(true);
  });

  it('extracts ordered blocks, resolves relative images, and strips scripts', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <meta property="og:title" content="Scaling Agentic Workflows" />
          <meta name="author" content="Ada Lovelace" />
          <meta property="og:image" content="/images/hero.png" />
        </head>
        <body>
          <nav><a href="/">Home</a></nav>
          <article>
            <script>alert("xss")</script>
            <h2>Architecture Overview</h2>
            <p>Modern AI agent pipelines require deterministic tool routing and low-latency state.</p>
            <figure>
              <img data-src="/assets/diagram.webp" alt="Pipeline diagram" />
              <figcaption>Agent execution graph</figcaption>
            </figure>
            <blockquote>Simplicity scales better than brittle prompt chains.</blockquote>
            <ul>
              <li>Bounded concurrency</li>
              <li>Cache-first reads</li>
            </ul>
          </article>
        </body>
      </html>
    `;

    const res = extractArticleFromHtml(html, 'https://engineering.example.com/posts/agents');
    expect(res.ok).toBe(true);
    expect(res.article.title).toBe('Scaling Agentic Workflows');
    expect(res.article.byline).toBe('Ada Lovelace');
    expect(res.article.leadImage).toBe('https://engineering.example.com/images/hero.png');

    expect(res.article.blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'image',
      'quote',
      'list',
    ]);
    expect(res.article.blocks[2].src).toBe('https://engineering.example.com/assets/diagram.webp');
    expect(res.article.blocks[2].caption).toBe('Agent execution graph');
    expect(res.article.readingTimeMinutes).toBeGreaterThanOrEqual(1);
  });

  it('filters out junk images (.svg, logo/icon/tracking, small dimensions) and deduplicates consecutive blocks', () => {
    const html = `
      <html>
        <body>
          <article>
            <h1>Duplicate Headline</h1>
            <img src="/static/company-logo.png" width="800" height="400" />
            <img src="/assets/badge.svg" width="600" height="400" />
            <img src="/assets/tiny-thumb.png" width="120" height="80" />
            <img src="/assets/real-chart.png" width="900" height="500" alt="Real Chart" />
            <img src="/assets/real-chart.png" width="900" height="500" alt="Real Chart" />
            <p>First unique paragraph with enough length to be kept cleanly.</p>
            <p>First unique paragraph with enough length to be kept cleanly.</p>
          </article>
        </body>
      </html>
    `;
    const res = extractArticleFromHtml(html, 'https://example.com/article');
    expect(res.ok).toBe(true);
    const images = res.article.blocks.filter((b) => b.type === 'image');
    expect(images).toHaveLength(1);
    expect(images[0].src).toBe('https://example.com/assets/real-chart.png');
    const paras = res.article.blocks.filter((b) => b.type === 'paragraph');
    expect(paras).toHaveLength(1);
  });

  it('returns ok: false when Cloudflare bot wall or empty body is detected', () => {
    const blockedHtml = `<html><body><div>Attention Required! | Cloudflare</div><p>Enable JavaScript and cookies to continue</p></body></html>`;
    const res = extractArticleFromHtml(blockedHtml, 'https://example.com/paywalled');
    expect(res.ok).toBe(false);
  });
});

describe('Content-Based Subject Grouping & 7-Day Weekly Filter', () => {
  it('groups articles into meaningful subject categories and builds 7-day summary', () => {
    const nowMs = Date.parse('2026-12-01T12:00:00.000Z');
    const items = [
      {
        id: '1',
        title: 'Multi-agent MCP orchestration patterns for production workflows',
        url: 'https://example.com/1',
        publisher: 'DevBlog',
        timestamp: nowMs - 2 * 24 * 3600 * 1000,
      },
      {
        id: '2',
        title: 'NVIDIA Blackwell GPU cluster benchmarks for LLM inference',
        url: 'https://example.com/2',
        publisher: 'ChipsWeekly',
        timestamp: nowMs - 3 * 24 * 3600 * 1000,
      },
      {
        id: '3',
        title: 'Old startup Series A funding round from last month',
        url: 'https://example.com/3',
        publisher: 'TechNews',
        timestamp: nowMs - 14 * 24 * 3600 * 1000,
      },
    ];

    expect(classifyArticleSubject(items[0])).toBe('AI Agents & Workflows');
    expect(classifyArticleSubject(items[1])).toBe('Infra, GPUs & Hardware');
    expect(classifyArticleSubject(items[2])).toBe('Startups, Funding & Business');

    const last7 = filterLast7DaysArticles(items, nowMs);
    expect(last7).toHaveLength(2);

    const grouped = groupArticlesBySubject(last7);
    expect(grouped['AI Agents & Workflows']).toHaveLength(1);
    expect(grouped['Infra, GPUs & Hardware']).toHaveLength(1);

    const weekly = buildLocalWeeklySummary(last7);
    expect(weekly.biggestWeeklyShifts).toContain('Tracked 2 signals');
    expect(weekly.categoryChartData.length).toBe(2);
  });
});
