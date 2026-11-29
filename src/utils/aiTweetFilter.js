const TRUSTED_AI_DOMAINS = [
  'arxiv.org',
  'github.com',
  'huggingface.co',
  'openai.com',
  'anthropic.com',
  'deepmind.google',
  'ai.meta.com',
  'substack.com',
  'youtube.com',
  'youtu.be',
];

const AI_KEYWORD_PATTERNS = [
  /\b(ai|agi|llm|llms|vlm|ml|nlp|rl|rlhf|dpo|ppo|sft|qlora|lora)\b/i,
  /\b(gpt-?[0-9a-z.]*|chatgpt|claude|gemini|llama|mistral|grok|deepseek|qwen|sonnet|opus|haiku)\b/i,
  /\b(openai|anthropic|deepmind|hugging\s?face|cohere|perplexity|xai|nvidia|langchain|llamaindex|pytorch|keras|vllm|llama\.cpp|ggml|flashattention|bitsandbytes)\b/i,
  /\b(agent|agents|agentic|rag|retrieval|eval|evals|evaluation|benchmark|arc-agi|inference|training|pre-?training|post-?training|fine-?tun(e|ing)|quantiz(ation|ed)|distillation)\b/i,
  /\b(neural|transformer|attention|reasoning|chain-of-thought|test-time|multimodal|robotics|embodied|world model|open-?weights|open-?source|weights|tokens|context window|mcp)\b/i,
  /\b(gpu|gpus|cuda|tpu|blackwell|h100|h200|b200|compute|datacenter|tensor|arxiv|paper|preprint)\b/i,
  /\b(ai hiring|ai engineer|ml engineer|research scientist|tech layoffs|ai safety|alignment)\b/i,
];

const NOISE_BLOCKLIST_PATTERNS = [
  /\b(election|vote|voter|ballot|democrat|republican|congress|senate|president|trump|biden|kamala|campaign|tariff|geopolitic|border|immigration)\b/i,
  /\b(nba|nfl|mlb|fifa|world cup|super bowl|touchdown|playoffs|soccer|football|basketball|tennis|cricket|golf)\b/i,
  /\b(crypto|bitcoin|btc|ethereum|eth|solana|sol|memecoin|doge|airdrop|nft|web3|tokenomics)\b/i,
  /\b(celebrity|kardashian|taylor swift|oscars|grammys|box office|red carpet)\b/i,
  /\b(happy birthday|good morning|happy new year|merry christmas|vacation|flight delay|hotel|dinner|coffee)\b/i,
];

function hasTrustedAiLink(text = '', url = '') {
  const combined = `${text} ${url}`.toLowerCase();
  return TRUSTED_AI_DOMAINS.some((domain) => combined.includes(domain));
}

function parseCustomKeywordPatterns(customKeywordsStr = '') {
  if (!customKeywordsStr.trim()) return [];
  return customKeywordsStr
    .split(',')
    .map((kw) => kw.trim())
    .filter(Boolean)
    .map((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i');
    });
}

export function isAiRelevantTweet(tweet, customKeywordsStr = '') {
  const text = (tweet?.text || '').trim();
  const url = tweet?.url || '';
  if (!text) return false;

  // 1. Drop junk immediately: RT @, pure emoji/one-word, or < 35 chars without trusted AI link
  if (/^RT\s+@/i.test(text)) return false;

  const hasTrustedLink = hasTrustedAiLink(text, url);
  const alphaText = text.replace(/https?:\/\/\S+/g, '').replace(/[^\p{L}\p{N}\s]/gu, '').trim();
  if ((text.length < 35 || alphaText.split(/\s+/).length < 4) && !hasTrustedLink) {
    return false;
  }

  // 2. Check strong AI/ML/Tech keywords + user's custom keywords
  const customPatterns = parseCustomKeywordPatterns(customKeywordsStr);
  const matchesAiKeyword =
    AI_KEYWORD_PATTERNS.some((re) => re.test(text)) ||
    customPatterns.some((re) => re.test(text));

  // 3. Noise blocklist: drop off-topic unless it ALSO has a strong AI technical keyword
  const matchesNoise = NOISE_BLOCKLIST_PATTERNS.some((re) => re.test(text));
  if (matchesNoise && !matchesAiKeyword) {
    return false;
  }

  // 4. Must match at least one AI keyword or trusted AI link
  return matchesAiKeyword || hasTrustedLink;
}

export function filterAiTweets(tweets = [], { strict = true, customKeywords = '' } = {}) {
  if (!strict) {
    return { kept: tweets, hiddenCount: 0 };
  }
  const kept = [];
  let hiddenCount = 0;

  for (const tweet of tweets) {
    if (isAiRelevantTweet(tweet, customKeywords)) {
      kept.push(tweet);
    } else {
      hiddenCount += 1;
    }
  }

  return { kept, hiddenCount };
}
