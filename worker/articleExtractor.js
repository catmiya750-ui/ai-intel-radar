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

function cleanInlineText(html = '') {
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

function resolveAbsoluteImageUrl(rawUrl, baseUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('data:image') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('javascript:')
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol === 'http:') {
      resolved.protocol = 'https:';
    }
    if (resolved.protocol !== 'https:') {
      return null;
    }
    const lowerPath = (resolved.pathname + resolved.search).toLowerCase();
    if (lowerPath.endsWith('.svg') || lowerPath.endsWith('.ico') || lowerPath.includes('.svg?')) {
      return null;
    }
    if (JUNK_IMAGE_RE.test(resolved.toString())) {
      return null;
    }
    return resolved.toString();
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
  if (articleMatch && cleanInlineText(articleMatch[1]).length > 180) {
    return stripNoise(articleMatch[1]);
  }
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch && cleanInlineText(mainMatch[1]).length > 180) {
    return stripNoise(mainMatch[1]);
  }
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return stripNoise(bodyMatch ? bodyMatch[1] : html);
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
    cleanInlineText(ogTitle) ||
    cleanInlineText(h1Match?.[1] || '') ||
    cleanInlineText(titleTagMatch?.[1] || '');

  const byline =
    cleanInlineText(extractMetaContent(html, 'name', 'author')) ||
    cleanInlineText(extractMetaContent(html, 'property', 'article:author')) ||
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
  const seenImageUrls = new Set();

  // Single-pass ordered block matcher preserving exact document reading order
  const blockRegex =
    /<(h[23])\b[^>]*>([\s\S]*?)<\/\1>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<pre\b[^>]*>([\s\S]*?)<\/pre>|<(ul|ol)\b[^>]*>([\s\S]*?)<\/\5>|<figure\b[^>]*>([\s\S]*?)<\/figure>|<p\b[^>]*>([\s\S]*?)<\/p>|<img\b[^>]*>/gi;

  let match;
  while ((match = blockRegex.exec(container)) !== null) {
    const full = match[0];

    if (match[1]) {
      const level = match[1].toLowerCase() === 'h3' ? 3 : 2;
      const text = cleanInlineText(match[2]);
      if (text && text.length >= 2) {
        rawBlocks.push({ type: 'heading', level, text });
      }
      continue;
    }

    if (match[3] !== undefined) {
      const text = cleanInlineText(match[3]);
      if (text && text.length >= 10) {
        rawBlocks.push({ type: 'quote', text });
      }
      continue;
    }

    if (match[4] !== undefined) {
      const text = decodeEntities(match[4].replace(/<[^>]+>/g, '')).trim();
      if (text && text.length >= 4) {
        rawBlocks.push({ type: 'code', text });
      }
      continue;
    }

    if (match[5]) {
      const ordered = match[5].toLowerCase() === 'ol';
      const itemMatches = match[6].match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi) || [];
      const items = itemMatches
        .map((li) => cleanInlineText(li))
        .filter((t) => t.length > 0);
      if (items.length > 0) {
        rawBlocks.push({ type: 'list', ordered, items });
      }
      continue;
    }

    if (match[7] !== undefined) {
      const imgTag = match[7].match(/<img\b[^>]*>/i)?.[0];
      if (imgTag) {
        const src = isValidImageTag(imgTag, baseUrl);
        if (src && !seenImageUrls.has(src)) {
          seenImageUrls.add(src);
          const alt = getAttr(imgTag, 'alt') || '';
          const capMatch = match[7].match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
          const caption = capMatch ? cleanInlineText(capMatch[1]) : '';
          rawBlocks.push({ type: 'image', src, alt, caption });
        }
      }
      continue;
    }

    if (match[8] !== undefined) {
      const innerImg = match[8].match(/<img\b[^>]*>/i)?.[0];
      if (innerImg) {
        const src = isValidImageTag(innerImg, baseUrl);
        if (src && !seenImageUrls.has(src)) {
          seenImageUrls.add(src);
          rawBlocks.push({
            type: 'image',
            src,
            alt: getAttr(innerImg, 'alt') || '',
            caption: '',
          });
        }
      }
      const text = cleanInlineText(match[8]);
      if (text && text.length >= 20) {
        rawBlocks.push({ type: 'paragraph', text });
      }
      continue;
    }

    if (full.toLowerCase().startsWith('<img')) {
      const src = isValidImageTag(full, baseUrl);
      if (src && !seenImageUrls.has(src)) {
        seenImageUrls.add(src);
        rawBlocks.push({
          type: 'image',
          src,
          alt: getAttr(full, 'alt') || '',
          caption: '',
        });
      }
    }
  }

  // Deduplicate consecutive identical images or paragraphs
  const blocks = [];
  for (const block of rawBlocks) {
    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === block.type) {
      if (block.type === 'image' && prev.src === block.src) continue;
      if (block.type === 'paragraph' && prev.text === block.text) continue;
    }
    blocks.push(block);
  }

  const textBlocksCount = blocks.filter(
    (b) => b.type === 'paragraph' || b.type === 'list'
  ).length;

  if (textBlocksCount === 0) {
    return {
      ok: false,
      reason: 'Could not extract readable article body (likely paywalled or JS-rendered)',
    };
  }

  // Compute readingTimeMinutes (word count / 220)
  let wordCount = 0;
  for (const b of blocks) {
    if (b.text) wordCount += b.text.split(/\s+/).filter(Boolean).length;
    if (b.items) {
      for (const li of b.items) {
        wordCount += li.split(/\s+/).filter(Boolean).length;
      }
    }
  }
  const readingTimeMinutes = Math.max(1, Math.round(wordCount / 220));

  return {
    ok: true,
    article: {
      title: title || 'Untitled Article',
      byline,
      publishedAt,
      leadImage,
      readingTimeMinutes,
      blocks: blocks.slice(0, 140),
    },
  };
}
