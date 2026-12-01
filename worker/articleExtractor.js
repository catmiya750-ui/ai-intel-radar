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

function resolveAbsoluteUrl(rawUrl, baseUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) {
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

function getAttr(tagHtml, attrName) {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    'i'
  );
  const match = tagHtml.match(re);
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '').trim() : '';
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
  const leadImage = resolveAbsoluteUrl(rawOgImage, baseUrl);

  const container = extractPrimaryContainer(html);
  const blocks = [];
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
        blocks.push({ type: 'heading', level, text });
      }
      continue;
    }

    if (match[3] !== undefined) {
      const text = cleanInlineText(match[3]);
      if (text && text.length >= 10) {
        blocks.push({ type: 'quote', text });
      }
      continue;
    }

    if (match[4] !== undefined) {
      const text = decodeEntities(match[4].replace(/<[^>]+>/g, '')).trim();
      if (text && text.length >= 4) {
        blocks.push({ type: 'code', text });
      }
      continue;
    }

    if (match[5]) {
      const itemMatches = match[6].match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi) || [];
      const items = itemMatches
        .map((li) => cleanInlineText(li))
        .filter((t) => t.length > 0);
      if (items.length > 0) {
        blocks.push({ type: 'list', items });
      }
      continue;
    }

    if (match[7] !== undefined) {
      const imgTag = match[7].match(/<img\b[^>]*>/i)?.[0];
      if (imgTag) {
        const rawSrc =
          getAttr(imgTag, 'src') ||
          getAttr(imgTag, 'data-src') ||
          getAttr(imgTag, 'data-lazy-src');
        const src = resolveAbsoluteUrl(rawSrc, baseUrl);
        if (src && !seenImageUrls.has(src)) {
          seenImageUrls.add(src);
          const alt = getAttr(imgTag, 'alt') || '';
          const capMatch = match[7].match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
          const caption = capMatch ? cleanInlineText(capMatch[1]) : '';
          blocks.push({ type: 'image', src, alt, caption });
        }
      }
      continue;
    }

    if (match[8] !== undefined) {
      // Check if paragraph wraps an inline image
      const innerImg = match[8].match(/<img\b[^>]*>/i)?.[0];
      if (innerImg) {
        const rawSrc =
          getAttr(innerImg, 'src') || getAttr(innerImg, 'data-src');
        const src = resolveAbsoluteUrl(rawSrc, baseUrl);
        if (src && !seenImageUrls.has(src)) {
          seenImageUrls.add(src);
          blocks.push({
            type: 'image',
            src,
            alt: getAttr(innerImg, 'alt') || '',
            caption: '',
          });
        }
      }
      const text = cleanInlineText(match[8]);
      if (text && text.length >= 20) {
        blocks.push({ type: 'paragraph', text });
      }
      continue;
    }

    if (full.toLowerCase().startsWith('<img')) {
      const rawSrc =
        getAttr(full, 'src') ||
        getAttr(full, 'data-src') ||
        getAttr(full, 'data-lazy-src');
      const src = resolveAbsoluteUrl(rawSrc, baseUrl);
      if (src && !seenImageUrls.has(src)) {
        seenImageUrls.add(src);
        blocks.push({
          type: 'image',
          src,
          alt: getAttr(full, 'alt') || '',
          caption: '',
        });
      }
    }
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

  return {
    ok: true,
    article: {
      title: title || 'Untitled Article',
      byline,
      publishedAt,
      leadImage,
      blocks: blocks.slice(0, 140),
    },
  };
}
