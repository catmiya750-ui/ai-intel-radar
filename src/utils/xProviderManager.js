import { filterAiTweets } from './aiTweetFilter';

export const X_RUNTIME_STORAGE_KEY = 'ai_tech_intel_x_runtime_v1';
export const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;

const AI_ANY_WORDS = [
  'AI',
  'LLM',
  'model',
  'agent',
  'GPT',
  'Claude',
  'Gemini',
  'DeepMind',
  'OpenAI',
  'Anthropic',
  'Llama',
  'Mistral',
  'Grok',
  'NVIDIA',
  'GPU',
  'inference',
  'training',
  'benchmark',
  'paper',
  'arXiv',
  'neural',
  'transformer',
  'reasoning',
  'robotics',
  'open-source',
  'evals',
  'coding',
  'weights',
  'tokens',
  'AGI',
];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getCurrentDayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function getDefaultXRuntime() {
  return {
    monthKey: getCurrentMonthKey(),
    dayKey: getCurrentDayKey(),
    usage: {
      brightdata: 0,
      weir: 0,
    },
    usedToday: 0,
    stickyFailoverTo: null, // null | 'brightdata' | 'weir'
    lastFetchedAt: null,
    latestCycleId: null,
    batchCursor: 0,
    tweetsByHandle: {}, // { '@sama': [tweet1, tweet2, tweet3] }
    hiddenJunkCount: 0,
    lastStatusMessage: '',
  };
}

export function applyMonthlyAndDailyReset(runtime) {
  const currentMonth = getCurrentMonthKey();
  const currentDay = getCurrentDayKey();
  let next = { ...runtime };

  // Monthly auto-reset on the 1st of every month
  if (next.monthKey !== currentMonth) {
    next = {
      ...next,
      monthKey: currentMonth,
      dayKey: currentDay,
      usage: { brightdata: 0, weir: 0 },
      usedToday: 0,
      stickyFailoverTo: null,
      lastStatusMessage: 'Monthly quota auto-reset completed. Primary provider restored.',
    };
  } else if (next.dayKey !== currentDay) {
    next = {
      ...next,
      dayKey: currentDay,
      usedToday: 0,
    };
  }

  return next;
}

export function loadXRuntime() {
  try {
    const raw = localStorage.getItem(X_RUNTIME_STORAGE_KEY);
    if (!raw) return getDefaultXRuntime();
    const parsed = JSON.parse(raw);
    const merged = {
      ...getDefaultXRuntime(),
      ...parsed,
      usage: {
        brightdata: Number(parsed?.usage?.brightdata) || 0,
        weir: Number(parsed?.usage?.weir) || 0,
      },
      tweetsByHandle:
        parsed?.tweetsByHandle && typeof parsed.tweetsByHandle === 'object'
          ? parsed.tweetsByHandle
          : {},
    };
    const normalized = applyMonthlyAndDailyReset(merged);
    saveXRuntime(normalized);
    return normalized;
  } catch {
    return getDefaultXRuntime();
  }
}

export function saveXRuntime(runtime) {
  try {
    localStorage.setItem(X_RUNTIME_STORAGE_KEY, JSON.stringify(runtime));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProviderUsage(providerId) {
  const runtime = loadXRuntime();
  const next = {
    ...runtime,
    usage: {
      ...runtime.usage,
      [providerId]: 0,
    },
    stickyFailoverTo:
      runtime.stickyFailoverTo && runtime.stickyFailoverTo !== providerId
        ? null
        : runtime.stickyFailoverTo,
    lastStatusMessage: `Reset ${
      providerId === 'brightdata' ? 'Bright Data' : 'Weir'
    } monthly usage counter to 0.`,
  };
  saveXRuntime(next);
  return next;
}

export function calculateQuotaBudget(xProviders) {
  const bdLimit = Number(xProviders?.brightdata?.monthlyLimit) || 500;
  const weirLimit = Number(xProviders?.weir?.monthlyLimit) || 500;
  const totalMonthlyBudget = bdLimit + weirLimit;
  const dailyCreditCap = Math.max(1, Math.floor(totalMonthlyBudget / 30));
  const perRefreshCap = Math.max(1, Math.floor(dailyCreditCap / 5));
  return {
    bdLimit,
    weirLimit,
    totalMonthlyBudget,
    dailyCreditCap,
    perRefreshCap,
  };
}

export function isProviderExhausted(providerId, runtime, xProviders) {
  const config = xProviders?.[providerId];
  if (!config?.apiKey?.trim()) return true;
  const limit = Number(config.monthlyLimit) || 500;
  const used = Number(runtime?.usage?.[providerId]) || 0;
  return used >= Math.floor(limit * 0.95);
}

export function resolveActiveProvider(runtime, xProviders) {
  const primary =
    xProviders?.primaryProvider === 'weir' ? 'weir' : 'brightdata';
  const backup = primary === 'brightdata' ? 'weir' : 'brightdata';

  const hasAnyKey = Boolean(
    xProviders?.brightdata?.apiKey?.trim() || xProviders?.weir?.apiKey?.trim()
  );
  if (!hasAnyKey) {
    return {
      activeProvider: null,
      mode: 'demo',
      isFailover: false,
      label: 'Demo Mode (Add Keys in Settings)',
    };
  }

  // Sticky failover for the rest of the calendar month
  if (runtime.stickyFailoverTo === backup) {
    if (!isProviderExhausted(backup, runtime, xProviders)) {
      return {
        activeProvider: backup,
        mode: 'live',
        isFailover: true,
        label: `Active: ${backup === 'brightdata' ? 'Bright Data' : 'Weir'} (Failover)`,
      };
    }
    return {
      activeProvider: null,
      mode: 'paused',
      isFailover: true,
      label: 'Quota Paused — Showing Cached Tweets',
    };
  }

  if (!isProviderExhausted(primary, runtime, xProviders)) {
    return {
      activeProvider: primary,
      mode: 'live',
      isFailover: false,
      label: `Active: ${primary === 'brightdata' ? 'Bright Data' : 'Weir'} (Primary)`,
    };
  }

  // Primary reached >= 95% or missing key -> try Backup
  if (!isProviderExhausted(backup, runtime, xProviders)) {
    return {
      activeProvider: backup,
      mode: 'live',
      isFailover: true,
      label: `Active: ${backup === 'brightdata' ? 'Bright Data' : 'Weir'} (Failover)`,
    };
  }

  return {
    activeProvider: null,
    mode: 'paused',
    isFailover: true,
    label: 'Quota Paused — Showing Cached Tweets',
  };
}

export function getNextRefreshCountdown(lastFetchedAt) {
  if (!lastFetchedAt) {
    return { ready: true, text: 'Ready to fetch' };
  }
  const elapsed = Date.now() - Number(lastFetchedAt);
  const remaining = FIVE_HOURS_MS - elapsed;
  if (remaining <= 0) {
    return { ready: true, text: 'Ready to refresh' };
  }
  const hours = Math.floor(remaining / 3600000);
  const mins = Math.floor((remaining % 3600000) / 60000);
  return {
    ready: false,
    remainingMs: remaining,
    text: `Next refresh in ${hours}h ${mins}m`,
  };
}

function shouldTriggerFailover(status, errorText = '') {
  if (!status || status >= 500) return true;
  if ([402, 403, 429].includes(status)) return true;
  return /(limit|quota|exhausted|insufficient credits)/i.test(errorText);
}

async function proxyOrDirectFetch(targetUrl, { method = 'POST', headers = {}, body } = {}) {
  const isLocalDev =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  if (isLocalDev) {
    try {
      const proxyRes = await fetch('/api/x-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUrl, method, headers, body }),
      });
      if (proxyRes.status !== 404) {
        return proxyRes;
      }
    } catch {
      // Fall back to direct fetch if proxy is unavailable
    }
  }

  return fetch(targetUrl, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function normalizeTweetRecord(raw, fallbackHandle, cycleId) {
  const handleRaw =
    raw.handle ||
    raw.username ||
    raw.user_posted ||
    raw.user?.screen_name ||
    raw.author?.username ||
    fallbackHandle ||
    '';
  const handle = handleRaw.startsWith('@') ? handleRaw : `@${handleRaw}`;
  const tweetId = String(
    raw.id || raw.id_str || raw.tweet_id || `${handle}-${Date.now()}`
  );
  const createdAt =
    raw.created_at ||
    raw.date_posted ||
    raw.timestamp ||
    raw.date ||
    new Date().toISOString();
  const ts = Date.parse(createdAt);

  return {
    id: tweetId,
    handle,
    text: raw.text || raw.full_text || raw.description || raw.content || '',
    createdAt,
    timestamp: Number.isNaN(ts) ? Date.now() : ts,
    url:
      raw.url ||
      `https://x.com/${handle.replace(/^@/, '')}/status/${tweetId}`,
    likes: Number(raw.likes ?? raw.favorite_count ?? 0),
    retweets: Number(raw.retweets ?? raw.reposts ?? raw.retweet_count ?? 0),
    replies: Number(raw.replies ?? raw.reply_count ?? 0),
    cycleId,
  };
}

async function callBrightDataProvider(config, batchHandles, newestSinceIso, cycleId) {
  const payload = batchHandles.map((h) => ({
    url: `https://x.com/${h.replace(/^@/, '')}`,
    query:
      '-filter:replies -filter:nativeretweets lang:en (AI OR LLM OR model OR agent OR GPT OR Claude OR Gemini OR DeepMind OR OpenAI OR Anthropic OR arXiv OR benchmark)',
    ...(newestSinceIso ? { since: newestSinceIso } : {}),
  }));

  const res = await proxyOrDirectFetch(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: payload,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || `Bright Data HTTP ${res.status}`);
    err.status = res.status;
    err.body = errText;
    throw err;
  }

  let data = await res.json();

  // If Bright Data returns an async snapshot_id, poll briefly for results
  if (data && !Array.isArray(data) && data.snapshot_id) {
    const snapId = data.snapshot_id;
    let resolved = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      await new Promise((r) => setTimeout(r, 2500));
      const snapRes = await proxyOrDirectFetch(
        `https://api.brightdata.com/datasets/v3/snapshot/${encodeURIComponent(
          snapId
        )}?format=json`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${config.apiKey.trim()}` },
        }
      );
      if (snapRes.status === 200) {
        const snapJson = await snapRes.json();
        if (Array.isArray(snapJson)) {
          resolved = snapJson;
          break;
        }
      }
    }
    if (!resolved) {
      throw new Error(
        `Bright Data scrape queued (snapshot ${snapId}). Click Force Refresh in ~15s.`
      );
    }
    data = resolved;
  }

  const records = Array.isArray(data)
    ? data
    : Array.isArray(data?.items)
    ? data.items
    : [];

  const tweets = records
    .map((r) => normalizeTweetRecord(r, batchHandles[0], cycleId))
    .filter((t) => t.text);

  return {
    tweets,
    creditsCharged: Math.max(records.length, tweets.length),
  };
}

async function callWeirProvider(config, batchHandles, newestTweetId, cycleId) {
  const res = await proxyOrDirectFetch(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: {
      fromUsers: batchHandles.map((h) => h.replace(/^@/, '')),
      onlyOriginal: true,
      query: '-filter:nativeretweets',
      language: 'en',
      anyWords: AI_ANY_WORDS,
      sort: 'latest',
      ...(newestTweetId ? { sinceId: newestTweetId } : {}),
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || `Weir HTTP ${res.status}`);
    err.status = res.status;
    err.body = errText;
    throw err;
  }

  const headerCredits = Number(res.headers.get('x-credits-charged'));
  const data = await res.json();
  const records = Array.isArray(data)
    ? data
    : Array.isArray(data?.tweets)
    ? data.tweets
    : Array.isArray(data?.data)
    ? data.data
    : [];

  const tweets = records
    .map((r) => normalizeTweetRecord(r, batchHandles[0], cycleId))
    .filter((t) => t.text);

  const creditsCharged =
    !Number.isNaN(headerCredits) && headerCredits > 0
      ? headerCredits
      : records.length;

  return {
    tweets,
    creditsCharged,
  };
}

function mergePastThreeTweets(existingByHandle, incomingTweets) {
  const next = { ...existingByHandle };
  const groupedIncoming = {};

  for (const tweet of incomingTweets) {
    const key = tweet.handle.toLowerCase();
    if (!groupedIncoming[key]) groupedIncoming[key] = [];
    groupedIncoming[key].push(tweet);
  }

  for (const [lowerHandle, list] of Object.entries(groupedIncoming)) {
    const existingKey =
      Object.keys(next).find((k) => k.toLowerCase() === lowerHandle) ||
      list[0].handle;
    const prevList = Array.isArray(next[existingKey]) ? next[existingKey] : [];
    const byId = new Map();
    for (const t of [...list, ...prevList]) {
      if (!byId.has(t.id)) {
        byId.set(t.id, t);
      }
    }
    next[existingKey] = Array.from(byId.values())
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 3);
  }

  return next;
}

/**
 * Sequential failover fetch respecting 5-hour cooldown and daily budget cap.
 */
export async function fetchXTweetsWithFailover(xProviders, { force = false } = {}) {
  let runtime = loadXRuntime();
  const budget = calculateQuotaBudget(xProviders);
  const status = resolveActiveProvider(runtime, xProviders);

  if (status.mode === 'demo' || status.mode === 'paused') {
    runtime = {
      ...runtime,
      lastStatusMessage: status.label,
    };
    saveXRuntime(runtime);
    return { runtime, skipped: true, reason: status.mode };
  }

  const countdown = getNextRefreshCountdown(runtime.lastFetchedAt);
  if (!force && !countdown.ready) {
    return { runtime, skipped: true, reason: 'cooldown' };
  }

  const accountList = xProviders?.accounts || xProviders?.handles || [];
  const handles = accountList.map((a) => a.handle);
  if (handles.length === 0) {
    return { runtime, skipped: true, reason: 'no-handles' };
  }

  // Batch into groups of 10 handles per query and rotate across 5-hour cycles
  const batchSize = Math.min(handles.length, 10);
  const start = runtime.batchCursor % handles.length;
  const batchHandles = [];
  for (let i = 0; i < batchSize; i++) {
    batchHandles.push(handles[(start + i) % handles.length]);
  }
  const nextCursor = (start + batchSize) % handles.length;

  // Find newest saved tweet ID / timestamp across the batch for delta fetching
  let newestTweetId = null;
  let newestTimestamp = 0;
  for (const h of batchHandles) {
    const list = runtime.tweetsByHandle[h] || [];
    if (list[0] && (list[0].timestamp || 0) > newestTimestamp) {
      newestTimestamp = list[0].timestamp;
      newestTweetId = list[0].id;
    }
  }
  const newestSinceIso = newestTimestamp
    ? new Date(newestTimestamp).toISOString()
    : null;

  const cycleId = `cycle-${Date.now()}`;
  const primary = status.activeProvider;
  const backup = primary === 'brightdata' ? 'weir' : 'brightdata';

  const invokeProvider = (providerId) =>
    providerId === 'brightdata'
      ? callBrightDataProvider(
          xProviders.brightdata,
          batchHandles,
          newestSinceIso,
          cycleId
        )
      : callWeirProvider(xProviders.weir, batchHandles, newestTweetId, cycleId);

  try {
    const result = await invokeProvider(primary);
    const updatedUsage = {
      ...runtime.usage,
      [primary]: (runtime.usage[primary] || 0) + result.creditsCharged,
    };

    let nextSticky = runtime.stickyFailoverTo;
    const limit =
      primary === 'brightdata' ? budget.bdLimit : budget.weirLimit;
    if (updatedUsage[primary] >= Math.floor(limit * 0.95)) {
      nextSticky = backup;
    }

    const filterOpts = {
      strict: xProviders?.strictAiFilter !== false,
      customKeywords: xProviders?.customAiKeywords || '',
    };
    const { kept: aiTweets, hiddenCount } = filterAiTweets(result.tweets, filterOpts);

    const updatedRuntime = {
      ...runtime,
      usage: updatedUsage,
      usedToday: (runtime.usedToday || 0) + result.creditsCharged,
      stickyFailoverTo: nextSticky,
      lastFetchedAt: Date.now(),
      latestCycleId: cycleId,
      batchCursor: nextCursor,
      hiddenJunkCount: (runtime.hiddenJunkCount || 0) + hiddenCount,
      tweetsByHandle: mergePastThreeTweets(runtime.tweetsByHandle, aiTweets),
      lastStatusMessage: `Fetched ${aiTweets.length} AI tweets (${hiddenCount} off-topic hidden) via ${
        primary === 'brightdata' ? 'Bright Data' : 'Weir'
      }.`,
    };
    saveXRuntime(updatedRuntime);
    return { runtime: updatedRuntime, skipped: false };
  } catch (err) {
    // Do NOT increment usage on failed calls
    if (
      !status.isFailover &&
      shouldTriggerFailover(err.status, err.body || err.message) &&
      !isProviderExhausted(backup, runtime, xProviders)
    ) {
      // Sticky failover to Backup and retry sequentially once
      try {
        const backupResult = await invokeProvider(backup);
        const filterOpts = {
          strict: xProviders?.strictAiFilter !== false,
          customKeywords: xProviders?.customAiKeywords || '',
        };
        const { kept: aiTweets, hiddenCount } = filterAiTweets(
          backupResult.tweets,
          filterOpts
        );

        const updatedRuntime = {
          ...runtime,
          usage: {
            ...runtime.usage,
            [backup]: (runtime.usage[backup] || 0) + backupResult.creditsCharged,
          },
          usedToday: (runtime.usedToday || 0) + backupResult.creditsCharged,
          stickyFailoverTo: backup,
          lastFetchedAt: Date.now(),
          latestCycleId: cycleId,
          batchCursor: nextCursor,
          hiddenJunkCount: (runtime.hiddenJunkCount || 0) + hiddenCount,
          tweetsByHandle: mergePastThreeTweets(runtime.tweetsByHandle, aiTweets),
          lastStatusMessage: `Primary hit limit/error — sticky failover to ${
            backup === 'brightdata' ? 'Bright Data' : 'Weir'
          } active (${aiTweets.length} AI tweets).`,
        };
        saveXRuntime(updatedRuntime);
        return { runtime: updatedRuntime, skipped: false };
      } catch (backupErr) {
        const pausedRuntime = {
          ...runtime,
          stickyFailoverTo: backup,
          lastStatusMessage: `Both providers failed/exhausted: ${backupErr.message}`,
        };
        saveXRuntime(pausedRuntime);
        return { runtime: pausedRuntime, skipped: true, error: backupErr.message };
      }
    }

    const erroredRuntime = {
      ...runtime,
      lastStatusMessage: `X API error: ${err.message}`,
    };
    saveXRuntime(erroredRuntime);
    return { runtime: erroredRuntime, skipped: true, error: err.message };
  }
}

export function buildDemoTweetsByHandle(handles = []) {
  const now = Date.now();
  const sampleTemplates = [
    [
      'Shipping reliable evals before scaling agentic loops is the single highest-ROI engineering habit right now.',
      'Seeing 3x latency drops when combining speculative decoding with structured tool-calling.',
      'Open-weights reasoning models are closing the gap fast on verifiable coding benchmarks.',
    ],
    [
      'Long-context retrieval works best when paired with crisp metadata filtering and deterministic reranking.',
      'Our latest post-training run focused heavily on reducing hallucinated tool arguments.',
      'Excited to see more builders treating prompt/eval suites like unit tests in CI.',
    ],
    [
      'Inference cost per million tokens is dropping faster than most teams update their architecture assumptions.',
      'Small specialized models + clean verification harnesses beat monolithic prompts on cost and reliability.',
      'Sharing our notes on production observability for multi-step LLM workflows this week.',
    ],
  ];

  const demoMap = {};
  handles.forEach((entry, idx) => {
    const h = entry.handle;
    const clean = h.replace(/^@/, '');
    const templates = sampleTemplates[idx % sampleTemplates.length];
    demoMap[h] = templates.map((text, tIdx) => ({
      id: `demo-${clean}-${tIdx + 1}`,
      handle: h,
      text,
      createdAt: new Date(now - (tIdx + 1) * 3 * 3600 * 1000).toISOString(),
      timestamp: now - (tIdx + 1) * 3 * 3600 * 1000,
      url: `https://x.com/${clean}`,
      likes: 420 - tIdx * 85 + (idx % 5) * 40,
      retweets: 64 - tIdx * 12,
      replies: 28 - tIdx * 5,
      isDemo: true,
      cycleId: tIdx === 0 ? 'demo-latest' : 'demo-prev',
    }));
  });

  return demoMap;
}

export async function testXProviderConnection(providerId, config) {
  const key = config?.apiKey?.trim();
  if (!key) {
    return {
      ok: false,
      message: `Enter your ${
        providerId === 'brightdata' ? 'Bright Data' : 'Weir'
      } API key first.`,
    };
  }

  try {
    if (providerId === 'brightdata') {
      const datasetMatch = config.endpoint?.match(/dataset_id=([^&]+)/);
      const datasetId = datasetMatch ? datasetMatch[1] : 'gd_lwxkxvnf1cynvib9co';
      const res = await proxyOrDirectFetch(
        `https://api.brightdata.com/datasets/v3/snapshots?dataset_id=${encodeURIComponent(
          datasetId
        )}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${key}` },
        }
      );
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          message: `Bright Data HTTP ${res.status}: ${text.slice(0, 140) || 'Auth or endpoint error'}`,
        };
      }
      return { ok: true, message: 'Bright Data connected and authenticated!' };
    }

    const res = await proxyOrDirectFetch(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: { fromUsers: ['sama'], sort: 'latest', limit: 1 },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        ok: false,
        message: `Weir HTTP ${res.status}: ${text.slice(0, 140) || 'Auth or endpoint error'}`,
      };
    }
    return { ok: true, message: 'Weir connected and authenticated!' };
  } catch (err) {
    return { ok: false, message: `Connection failed: ${err.message}` };
  }
}
