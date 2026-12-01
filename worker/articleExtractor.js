function decodeEntities(text = '') {
  return String(text)
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&rsquo;/gi, '’')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rdquo;/gi, '”')
    .replace(/&ldquo;/gi, '“')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 1114111
        ? String.fromCodePoint(n)
        : '';
    });
}

function cleanPlainText(html = '') {
  return decodeEntities(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

const JUNK_IMAGE_RE =
  /(icon|logo|avatar|badge|emoji|sprite|tracking|pixel|button)/i;

function pickBestFromSrcset(srcset = '') {
  if (typeof srcset !== 'string' || !srcset.trim()) return '';
  const candidates = srcset
    .split(',')
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
  return candidates[candidates.length - 1] || candidates[0] || '';
}

function resolveAbsoluteUrl(rawUrl, baseUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('vbscript:')
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function resolveAbsoluteImageUrl(rawUrl, baseUrl) {
  const abs = resolveAbsoluteUrl(rawUrl, baseUrl);
  if (!abs) return null;
  try {
    const parsed = new URL(abs);
    if (parsed.protocol === 'http:') parsed.protocol = 'https:';
    const lowerPath = (parsed.pathname + parsed.search).toLowerCase();
    if (
      lowerPath.endsWith('.svg') ||
      lowerPath.endsWith('.ico') ||
      lowerPath.includes('.svg?')
    ) {
      return null;
    }
    if (JUNK_IMAGE_RE.test(parsed.toString())) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function getAttr(tagHtml, attrName) {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    'i'
  );
  const match = tagHtml.match(re);
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '').trim() : '';
}

function isValidImageTag(tagHtml, baseUrl) {
  const widthVal = parseInt(getAttr(tagHtml, 'width'), 10);
  const heightVal = parseInt(getAttr(tagHtml, 'height'), 10);
  if (Number.isFinite(widthVal) && widthVal > 0 && widthVal < 300) return null;
  if (Number.isFinite(heightVal) && heightVal > 0 && heightVal < 180) return null;

  const rawSrc =
    getAttr(tagHtml, 'src') ||
    getAttr(tagHtml, 'data-src') ||
    getAttr(tagHtml, 'data-lazy-src') ||
    pickBestFromSrcset(getAttr(tagHtml, 'srcset')) ||
    pickBestFromSrcset(getAttr(tagHtml, 'data-srcset'));

  return resolveAbsoluteImageUrl(rawSrc, baseUrl);
}

function extractMetaContent(html, attrName, attrValue) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const val = getAttr(tag, attrName);
    if (val.toLowerCase() === attrValue.toLowerCase()) {
      const content = getAttr(tag, 'content');
      if (content) return content;
    }
  }
  return '';
}

function extractPrimaryContainer(html) {
  const stripNoise = (s) =>
    s
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<header\b[\s\S]*?<\/header>/gi, ' ')
      .replace(/<footer\b[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<aside\b[\s\S]*?<\/aside>/gi, ' ')
      .replace(/<form\b[\s\S]*?<\/form>/gi, ' ')
      .replace(
        /<div\b[^>]*(?:cookie|consent|gdpr|share-buttons|social-share|newsletter-banner)[^>]*>[\s\S]*?<\/div>/gi,
        ' '
      )
      .replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ');

  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (articleMatch && cleanPlainText(articleMatch[1]).length > 180) {
    return stripNoise(articleMatch[1]);
  }
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch && cleanPlainText(mainMatch[1]).length > 180) {
    return stripNoise(mainMatch[1]);
  }
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return stripNoise(bodyMatch ? bodyMatch[1] : html);
}

function convertInlineHtmlToMarkdown(html = '', baseUrl, seenImageUrls) {
  let out = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  // Inline images
  out = out.replace(/<img\b[^>]*>/gi, (imgTag) => {
    const src = isValidImageTag(imgTag, baseUrl);
    if (!src || seenImageUrls.has(src)) return '';
    seenImageUrls.add(src);
    const alt = getAttr(imgTag, 'alt').replace(/[\[\]]/g, '') || 'Article image';
    return `\n\n![${alt}](${src})\n\n`;
  });

  // Inline code (before bold/italic so code content stays verbatim)
  out = out.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
    return text ? `\`${text.replace(/`/g, "'")}\`` : '';
  });

  // Strong / bold (allow nested inline tags inside)
  out = out.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const text = convertInlineHtmlToMarkdown(inner, baseUrl, seenImageUrls);
    return text ? `**${text.replace(/^\*\*|\*\*$/g, '')}**` : '';
  });

  // Em / italic
  out = out.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const text = convertInlineHtmlToMarkdown(inner, baseUrl, seenImageUrls);
    return text ? `*${text.replace(/^\*|\*$/g, '')}*` : '';
  });

  // Links (preserve inner bold/code formatting)
  out = out.replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a>/gi,
    (_, attrs, inner) => {
      const href = resolveAbsoluteUrl(getAttr(`<a ${attrs}>`, 'href'), baseUrl);
      const label = convertInlineHtmlToMarkdown(inner, baseUrl, seenImageUrls)
        .replace(/\n+/g, ' ')
        .trim();
      if (!label) return '';
      if (!href) return label;
      return `[${label.replace(/[\[\]]/g, '')}](${href})`;
    }
  );

  // Line breaks
  out = out.replace(/<br\s*\/?>/gi, '  \n');

  // Strip remaining tags & decode entities
  out = decodeEntities(out.replace(/<[^>]+>/g, ''));
  return out
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

function convertTableToMarkdown(tableHtml, baseUrl, seenImageUrls) {
  const rowMatches = tableHtml.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi) || [];
  if (rowMatches.length === 0) return '';

  const rows = rowMatches
    .map((tr) => {
      const cellMatches =
        tr.match(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi) || [];
      return cellMatches.map((cell) =>
        convertInlineHtmlToMarkdown(cell, baseUrl, seenImageUrls)
          .replace(/\|/g, '\\|')
          .replace(/\n+/g, ' ')
          .trim()
      );
    })
    .filter((r) => r.length > 0);

  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount === 0) return '';

  const padRow = (r) =>
    Array.from({ length: colCount }, (_, idx) => r[idx] || '');

  const header = padRow(rows[0]);
  const separator = Array.from({ length: colCount }, () => '---');
  const body = rows.slice(1).map(padRow);

  return [
    `| ${header.join(' | ')} |`,
    `| ${separator.join(' | ')} |`,
    ...body.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

function slugifyHeading(text = '') {
  return (
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

/**
 * If a section under a heading contains 4+ consecutive short standalone paragraphs
 * (< 220 chars each), auto-convert them into clean Markdown bullet points.
 */
function autoListShortBlurbs(blocks) {
  const result = [];
  let i = 0;
  while (i < blocks.length) {
    if (blocks[i].type === 'paragraph' && blocks[i].md.length < 220) {
      let j = i;
      while (
        j < blocks.length &&
        blocks[j].type === 'paragraph' &&
        blocks[j].md.length < 220 &&
        !blocks[j].md.startsWith('![')
      ) {
        j += 1;
      }
      if (j - i >= 4) {
        const bullets = blocks
          .slice(i, j)
          .map((b) => `- ${b.md}`)
          .join('\n');
        result.push({ type: 'list', md: bullets });
        i = j;
        continue;
      }
    }
    result.push(blocks[i]);
    i += 1;
  }
  return result;
}

export function extractArticleFromHtml(html, baseUrl) {
  if (typeof html !== 'string' || !html.trim()) {
    return { ok: false, reason: 'Empty HTML response' };
  }

  const lower = html.toLowerCase();
  if (
    (lower.includes('cf-browser-verification') ||
      lower.includes('attention required! | cloudflare') ||
      lower.includes('enable javascript and cookies to continue')) &&
    html.length < 25000
  ) {
    return { ok: false, reason: 'Publisher bot protection or paywall detected' };
  }

  const ogTitle = extractMetaContent(html, 'property', 'og:title');
  const h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const titleTagMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    cleanPlainText(ogTitle) ||
    cleanPlainText(h1Match?.[1] || '') ||
    cleanPlainText(titleTagMatch?.[1] || '');

  const publisher =
    cleanPlainText(extractMetaContent(html, 'property', 'og:site_name')) ||
    (() => {
      try {
        return new URL(baseUrl).hostname.replace(/^www\./i, '');
      } catch {
        return null;
      }
    })();

  const byline =
    cleanPlainText(extractMetaContent(html, 'name', 'author')) ||
    cleanPlainText(extractMetaContent(html, 'property', 'article:author')) ||
    null;

  const publishedAt =
    extractMetaContent(html, 'property', 'article:published_time') ||
    extractMetaContent(html, 'name', 'pubdate') ||
    extractMetaContent(html, 'name', 'date') ||
    null;

  const rawOgImage =
    extractMetaContent(html, 'property', 'og:image') ||
    extractMetaContent(html, 'name', 'twitter:image');
  const leadImage = resolveAbsoluteImageUrl(rawOgImage, baseUrl);

  const container = extractPrimaryContainer(html);
  const rawBlocks = [];
  const headings = [];
  const seenImageUrls = new Set();

  const blockRegex =
    /<(h[2345])\b[^>]*>([\s\S]*?)<\/\1>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<pre\b([^>]*)>([\s\S]*?)<\/pre>|<table\b[^>]*>([\s\S]*?)<\/table>|<(ul|ol)\b[^>]*>([\s\S]*?)<\/\7>|<figure\b[^>]*>([\s\S]*?)<\/figure>|<p\b[^>]*>([\s\S]*?)<\/p>|<hr\b[^>]*\/?>|<img\b[^>]*>/gi;

  let match;
  let lastMd = '';
  const pushBlock = (type, md) => {
    const trimmed = (md || '').trim();
    if (!trimmed || trimmed === lastMd) return;
    if (
      title &&
      trimmed.replace(/^#+\s*/, '').toLowerCase() === title.toLowerCase()
    ) {
      return;
    }
    lastMd = trimmed;
    rawBlocks.push({ type, md: trimmed });
  };

  while ((match = blockRegex.exec(container)) !== null) {
    const full = match[0];

    if (match[1]) {
      const rawLevel = Number(match[1].slice(1));
      const level = Math.min(4, Math.max(2, rawLevel)); // h5 -> ####
      const text = cleanPlainText(match[2]);
      if (text && text.length >= 2) {
        headings.push({ level, text, id: slugifyHeading(text) });
        pushBlock('heading', `${'#'.repeat(level)} ${text}`);
      }
      continue;
    }

    if (match[3] !== undefined) {
      const text = convertInlineHtmlToMarkdown(match[3], baseUrl, seenImageUrls);
      if (text && text.length >= 10) {
        pushBlock(
          'quote',
          text
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n')
        );
      }
      continue;
    }

    if (match[5] !== undefined) {
      const preAttrs = match[4] || '';
      const codeClassMatch = match[5].match(
        /<code\b[^>]*class\s*=\s*["'][^"']*(?:language-|lang-)([a-z0-9_+-]+)/i
      );
      const preClassMatch = preAttrs.match(
        /(?:language-|lang-)([a-z0-9_+-]+)/i
      );
      const lang = codeClassMatch?.[1] || preClassMatch?.[1] || '';
      const text = decodeEntities(match[5].replace(/<[^>]+>/g, '')).trim();
      if (text && text.length >= 4) {
        pushBlock('code', `\`\`\`${lang}\n${text}\n\`\`\``);
      }
      continue;
    }

    if (match[6] !== undefined) {
      const tableMd = convertTableToMarkdown(match[6], baseUrl, seenImageUrls);
      if (tableMd) pushBlock('table', tableMd);
      continue;
    }

    if (match[7]) {
      const ordered = match[7].toLowerCase() === 'ol';
      const itemMatches = match[8].match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi) || [];
      const items = itemMatches
        .map((li) => convertInlineHtmlToMarkdown(li, baseUrl, seenImageUrls))
        .filter((t) => t.length > 0);
      if (items.length > 0) {
        pushBlock(
          'list',
          items
            .map((item, idx) => (ordered ? `${idx + 1}. ${item}` : `- ${item}`))
            .join('\n')
        );
      }
      continue;
    }

    if (match[9] !== undefined) {
      const imgTag = match[9].match(/<img\b[^>]*>/i)?.[0];
      if (imgTag) {
        const src = isValidImageTag(imgTag, baseUrl);
        if (src && !seenImageUrls.has(src)) {
          seenImageUrls.add(src);
          const capMatch = match[9].match(
            /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i
          );
          const caption = capMatch ? cleanPlainText(capMatch[1]) : '';
          const alt =
            caption ||
            getAttr(imgTag, 'alt').replace(/[\[\]]/g, '') ||
            'Article image';
          pushBlock('image', `![${alt}](${src})`);
        }
      }
      continue;
    }

    if (match[10] !== undefined) {
      const md = convertInlineHtmlToMarkdown(match[10], baseUrl, seenImageUrls);
      const plain = md.replace(/!\[[^\]]*\]\([^)]+\)/g, '').trim();
      if (md && (plain.length >= 16 || md.includes('!['))) {
        pushBlock('paragraph', md);
      }
      continue;
    }

    if (full.toLowerCase().startsWith('<hr')) {
      pushBlock('hr', '---');
      continue;
    }

    if (full.toLowerCase().startsWith('<img')) {
      const src = isValidImageTag(full, baseUrl);
      if (src && !seenImageUrls.has(src)) {
        seenImageUrls.add(src);
        const alt =
          getAttr(full, 'alt').replace(/[\[\]]/g, '') || 'Article image';
        pushBlock('image', `![${alt}](${src})`);
      }
    }
  }

  const structuredBlocks = autoListShortBlurbs(rawBlocks);

  const markdown = structuredBlocks
    .slice(0, 140)
    .map((b) => b.md)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const plainWordText = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/[#>*`|\-\[\]()]/g, ' ');
  const wordCount = plainWordText.split(/\s+/).filter(Boolean).length;

  if (!markdown || wordCount < 8) {
    return {
      ok: false,
      reason: 'Could not extract readable article body (likely paywalled or JS-rendered)',
    };
  }

  const readingTimeMinutes = Math.max(1, Math.round(wordCount / 220));

  return {
    ok: true,
    article: {
      title: title || 'Untitled Article',
      publisher,
      byline,
      publishedAt,
      readingTimeMinutes,
      leadImage,
      markdown,
      headings,
      sourceUrl: baseUrl,
    },
  };
}
