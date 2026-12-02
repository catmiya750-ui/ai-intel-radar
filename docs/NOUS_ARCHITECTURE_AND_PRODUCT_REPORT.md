# Nous (`AI & Career Intelligence`) — Complete Product & Architecture Report

**Version:** 1.0  
**Generated:** December 2, 2026  
**Repository:** `https://github.com/catmiya750-ui/ai-intel-radar.git`  
**Runtime Stack:** React 19.2 · Vite 8.4 · Tailwind CSS v4 · Cloudflare Workers · IndexedDB · Vitest  

---

## Table of Contents
1. [Section 1: Product Vision & High-Level System Architecture](#section-1-product-vision--high-level-system-architecture)
2. [Section 2: Application Execution & Workflow Order (Step-by-Step Lifecycle)](#section-2-application-execution--workflow-order-step-by-step-lifecycle)
3. [Section 3: UI Architecture, Navigation & Design System](#section-3-ui-architecture-navigation--design-system)
4. [Section 4: Deep-Dive Feature-by-Feature Engineering Breakdown (All 8 Modules)](#section-4-deep-dive-feature-by-feature-engineering-breakdown-all-8-modules)
5. [Section 5: Cloudflare Worker Edge Proxy & Security Reference (`worker/index.js`)](#section-5-cloudflare-worker-edge-proxy--security-reference-workerindexjs)
6. [Section 6: Data Storage Schemas (`IndexedDB` & `localStorage`)](#section-6-data-storage-schemas-indexeddb--localstorage)
7. [Section 7: Complete Interactive Button & Action Matrix](#section-7-complete-interactive-button--action-matrix)

---

## Section 1: Product Vision & High-Level System Architecture

### 1.1 Product Summary & Design Philosophy
**Nous (`AI & CAREER INTELLIGENCE`)** is a local-first, zero-recurring-cost AI, technology, research, and career intelligence workspace built on React, Vite, and Cloudflare Workers.

- **$0-Recurring-Cost Philosophy:** Every core intelligence pipeline—free article ingestion (7 independent public APIs/RSS feeds), multi-stage deduplication & story clustering, 5-factor ranking, rule-based executive radar synthesis, Plain-English Easy Summaries, Markdown article extraction, and live ATS job scraping—runs with **$0 paid API dependencies**.
- **Optional BYOK Free-Tier AI:** Users can optionally connect free-tier keys for **Google AI Studio** (`gemini-3.8-flash`, `gemini-3.5-flash-lite`), **Groq** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `qwen-qwq-32b`, `gemma2-9b-it`), or **OpenRouter** (`openrouter/free`, `google/gemma-4-31b:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, or any manual `:free` model ID). All AI synthesis passes through the **Hallucination Optimizer** (`temperature: 0.1` + verbatim `citedSpans` verification).
- **Privacy-First Local Architecture:** There is no centralized user database. All settings, API keys, bookmarks, summary caches, X runtime quotas, and up to 5,000 discovered articles live exclusively in the user's browser (`IndexedDB` + `localStorage` + `sessionStorage`). Cloudflare Workers act solely as stateless, SSRF-hardened CORS/fetch proxies.

### 1.2 System Architecture & Data-Flow Diagram

```text
+-----------------------------------------------------------------------------------+
|                        UPSTREAM FREE & BYOK DATA SOURCES                          |
|                                                                                   |
|  [Article Sources]          [ATS Job Portals]           [X / Socials & AI]        |
|  - Hacker News Firebase     - Greenhouse Boards API     - Bright Data X Scraper   |
|  - HN Algolia Search        - Lever Postings API        - Weir X Search API       |
|  - Google News / Bing RSS   - AshbyHQ Posting API       - Google AI / Groq /      |
|  - GDELT Doc 2.0 JSON       - SmartRecruiters API         OpenRouter (:free)      |
|  - DEV Community API        - Workday CXS JSON          - Pexels API (optional)   |
|  - arXiv Atom API                                                                 |
|  - Official Publisher RSS                                                         |
+--------------+------------------------+------------------------+------------------+
               |                        |                        |
               v                        v                        v
+-----------------------------------------------------------------------------------+
|               CLOUDFLARE WORKER EDGE PROXIES (worker/index.js)                    |
|               (Mirrored in Vite Dev Middleware via vite.config.js)                |
|                                                                                   |
|  POST /api/articles-proxy  |  POST /api/jobs-proxy  |  POST /api/x-proxy          |
|  - HTTPS + SSRF Allowlist  |  - ATS Host Allowlist  |  - Bright Data / Weir only  |
|  - 8s default / 18s GDELT  |                        |                             |
|  - ETag / 304 / Bing RSS   |  POST /api/article-reader                            |
|                            |  - Public HTTPS only, 8s timeout                     |
|                            |  - HTML -> GFM Markdown (worker/articleExtractor.js) |
+--------------+------------------------+------------------------+------------------+
               |                        |                        |
               v                        v                        v
+-----------------------------------------------------------------------------------+
|                        CLIENT-SIDE ENGINE & STORAGE                               |
|                                                                                   |
|  [IndexedDB: ai_tech_intel_articles_db]    [localStorage & sessionStorage]        |
|  - Store: articles (max 5,000 / 30d)       - ai_tech_intel_radar_settings_v1      |
|  - Store: syncCheckpoints                  - jobs_cache_v2 (6h TTL)               |
|                                            - ai_tech_intel_x_runtime_v1 (5h pace) |
|  [Processing Engines]                      - easy_summaries_cache                 |
|  - articleDeduplicator.js (Jaccard/Dice)   - formatted_articles_md_v1             |
|  - articleRanker.js (5-factor 0-100)       - article_reader_md_cache_v2 (session) |
|  - factVerifier.js (>=90% green badge)                                            |
+---------------------------------------+-------------------------------------------+
                                        |
                                        v
+-----------------------------------------------------------------------------------+
|                        REACT 19 UI & MULTI-THEME LAYER                            |
|                                                                                   |
|  Sidebar (8 Tabs) + TopBar + CommandPalette (Ctrl+K) + SettingsModal (5 Themes)   |
|  + EntityDrawer + ArticleReaderView (GFM Markdown, TOC, SmartArticleImage)        |
+-----------------------------------------------------------------------------------+
```

### 1.3 Complete Technology Stack Breakdown

| Layer | Technology | Version / Details |
| :--- | :--- | :--- |
| **UI Framework** | React | `^19.2.0` (`StrictMode`, `ErrorBoundary` at root & per-tab) |
| **Build Tool** | Vite | `^5.1.1` (`@vitejs/plugin-react`), Vite 8.4 client bundle |
| **Styling & Themes** | Tailwind CSS + CSS Custom Properties | `^4.1.17` (`@tailwindcss/vite`) + `src/styles/themes.css` (5 themes) |
| **Icons & Charts** | `lucide-react` & `recharts` | `^0.555.0` & `^3.5.1` (`BarChart`, `LineChart`, `ResponsiveContainer`) |
| **Markdown Rendering** | `react-markdown` + `remark-gfm` | Safe AST-based GFM rendering (zero `dangerouslySetInnerHTML`) |
| **Edge Runtime & Proxies** | Cloudflare Workers | `wrangler.jsonc` (`compatibility_date: 2025-11-29`, SPA assets + `/api/*`) |
| **Client Persistence** | IndexedDB + `localStorage` + `sessionStorage` | Native browser APIs (zero external DB dependencies) |
| **Automated Testing** | Vitest | Unit tests with mocked providers (`src/services/__tests__/`) |

---

## Section 2: Application Execution & Workflow Order (Step-by-Step Lifecycle)

### 2.1 Step 1: Boot & Zero-FOUC Theme Hydration
1. `index.html` executes a synchronous inline `<script>` inside `<head>` before React or CSS loads.
2. It reads `localStorage.getItem('ai_tech_intel_radar_settings_v1')`, extracts `uiPreferences.theme`, validates against `['linear-zinc', 'obsidian-amber', 'editorial-paper', 'midnight-bento', 'swiss-mono']` (defaulting to `'linear-zinc'`), and sets `data-theme`, `.dark` class, and `document.documentElement.style.colorScheme` (`'light'` or `'dark'`).
3. `src/main.jsx` imports `./index.css` and `./styles/themes.css`, then mounts `<App />` inside `<ErrorBoundary onReset={() => window.location.reload()}>`.

### 2.2 Step 2: Cache-First Hydration (`<50ms`)
Upon `<App />` initialization:
- **Synchronous `localStorage` state initializers:**
  - `settings` via `loadSettings()` (`ai_tech_intel_radar_settings_v1`, merged via `mergeWithDefaults`).
  - `uiPreferences` (`ai_tech_intel_ui_prefs_v1` for `cards` vs `compact` density).
  - `intelData` via `loadCachedIntel()` (`ai_tech_intel_radar_cache_v1`).
  - `hiringData` via `getInitialHiringData()` (`ai_tech_intel_hiring_cache_v1` + `ai_tech_intel_hiring_snapshots_v1`).
  - `radarReport` via `loadCachedRadarReport()` or immediate `runLocalAnalysis(cachedIntel, settings)`.
  - `bookmarks` (`ai_tech_intel_radar_bookmarks_v1`) and `xRuntime` (`ai_tech_intel_x_runtime_v1`).
- **Asynchronous `IndexedDB` hydration (`useEffect`):**
  - `getAllArticles()` and `getAllSyncCheckpoints()` load stored Discovery articles and source health checkpoints immediately into `discoveryArticles` and `discoveryCheckpoints` before any network call completes.

### 2.3 Step 3: Staggered Background Sync Pipeline (`articleSyncManager.js`)
1. After IndexedDB hydration, `triggerDiscoverySync(false)` runs (and repeats on a 5-minute `setInterval`).
2. An in-memory `SYNC_LOCK_KEY.active` flag prevents overlapping sync runs.
3. Due sources are filtered by `cfg.enabled !== false` and `Date.parse(checkpoint.nextRun) <= nowMs` against default staggered intervals:
   - **Hacker News API:** `10m`
   - **HN Algolia Search:** `15m`
   - **Google News RSS:** `15m`
   - **GDELT Doc 2.0:** `15m`
   - **DEV Community:** `30m`
   - **Official Publisher RSS:** `30m`
   - **arXiv Preprints:** `60m`
4. Due sources execute with **bounded concurrency of 3** (`mapWithConcurrency(dueSources, 3, ...)`).
5. On error, `errorCount` increments and `nextRun` uses exponential backoff with jitter: `60s * 2^min(errorCount - 1, 5) + random(0..15s)`.

### 2.4 Step 4: Normalization, Multi-Stage Deduplication & Story Clustering (`articleDeduplicator.js`)
1. **Canonical URL Normalization (`normalizeCanonicalUrl`):** Forces `https:`, lowercases hostname, strips `www.`, removes hash fragments, strips tracking parameters (`utm_*`, `fbclid`, `gclid`, `dclid`, `mc_cid`, `mc_eid`, `ref`, `ref_src`, `source`, `si`, `igshid`, `s`), sorts remaining query parameters, and strips trailing slashes.
2. **Exact URL Merge:** Incoming articles matching an existing `canonicalUrl` merge non-null `description`, `author`, `thumbnailUrl`, `popularity`, `keywords`, and `relatedArticleIds`.
3. **Title Matching & Story Clustering:** Within a **48-hour window** (`48 * 3600 * 1000` ms), articles with exact normalized lowercase titles or fuzzy token similarity `max(Jaccard, Dice) >= 0.78` are linked mutually via `relatedArticleIds`.

### 2.5 Step 5: 5-Factor Weighted Ranking & Classification (`articleRanker.js`)
1. **Classification (`classifyArticle`):** Matches title, description, and keywords against the editable `DEFAULT_TAXONOMY` (18 Technology categories + 14 Business categories) to populate `categories`, `domainGroup` (`"Technology" | "Business" | "Both"`), and `keywords`.
2. **Credibility Heuristic (`classifySourceCredibility`):** Assigns `sourceType` and baseline `credibilityScore`:
   - `Primary Source` (`92`)
   - `Research Preprint` (`85`)
   - `Independent Reporting` (`78`)
   - `Community Opinion` (`62`)
   - `Unverified` (`42`)
3. **5-Factor Trending Score (0–100):**
   ```text
   Trending = round(
     Relevance     * 0.30 +
     Freshness     * 0.25 +
     Popularity    * 0.20 +
     Credibility   * 0.15 +
     Corroboration * 0.10
   )
   ```
   - **Freshness:** Exponential time decay `100 * exp(-ageHours / 24)` clamped to `5..100`.
   - **Popularity:** Log-scaled per platform (`score + comments * 1.5` for HN; `reactions + comments * 2` for DEV.to). Missing popularity uses a neutral baseline of **`50`** so RSS/GDELT/arXiv feeds are never penalized.
   - **Corroboration:** Distinct publishers in the story cluster (`1` → `30`, `2` → `65`, `3` → `85`, `4+` → `100`).
   - **Publisher Dampening (`applyPublisherDampening`):** Subtracts `count * 5` per repeated publisher in the sorted view to keep feeds diverse.
4. `upsertArticles()` persists ranked articles to IndexedDB, and `pruneOldArticles()` enforces the 30-day / 5,000-article retention cap.

### 2.6 Step 6: On-Demand AI & Reader Pipelines
- Clicking any story/article opens `<ArticleReaderView />`, which checks `sessionStorage` (`article_reader_md_cache_v2`), calls `POST /api/article-reader`, checks `localStorage` (`formatted_articles_md_v1`), applies 0ms deterministic formatting (`formatRuleBasedMarkdown`), and optionally runs `formatArticleWithFreeLlm` (`temperature: 0.1`, `max_tokens: 2500`) in the background.
- Clicking **Easy Summary** triggers `generateEasySummary()` (`easy_summaries_cache` → local extraction or `temperature: 0.1` LLM call → `verifyAiSummary()`).

---

## Section 3: UI Architecture, Navigation & Design System

### 3.1 Complete Repository Directory & Component Map

```text
d:\ai--dasbored\
├── index.html                                # Pre-mount FOUC theme script, Nous favicon & title
├── package.json                              # Dependencies (React 19, Recharts, react-markdown, Vitest)
├── vite.config.js                            # Dev server + /api/{x,jobs,articles,article-reader} middleware
├── wrangler.jsonc                            # Cloudflare Workers config (dist assets + /api/* worker-first)
├── public/
│   ├── nous-logo.png                         # Distilled Signal Prism brand mark
│   └── favicon.svg                           # Standalone SVG prism icon
├── worker/
│   ├── index.js                              # Cloudflare Worker edge router & SSRF-hardened proxies
│   └── articleExtractor.js                   # Pure-JS HTML-to-GFM Markdown & metadata extractor
└── src/
    ├── main.jsx                              # Root ErrorBoundary + CSS/Theme imports
    ├── index.css                             # Tailwind v4 base, .deferred-card, animations, scrollbars
    ├── App.jsx                               # Global state, background sync timers, active tab & overlays
    ├── styles/themes.css                     # 5-theme semantic CSS variable system & WCAG AA overrides
    ├── constants/
    │   ├── branding.js                       # PRODUCT_NAME="Nous", PRODUCT_SUBTITLE, LOGO_IMAGE_PATH
    │   ├── navigation.js                     # NAV_TABS (8 sidebar tabs)
    │   ├── themes.js                         # UI_THEMES metadata & applyThemeToDocument()
    │   ├── settings.js                       # DEFAULT_SETTINGS, AI_PROVIDERS, 50 X leaders, RSS feeds
    │   ├── aiLabsDirectory.js                # Country-wise AI Labs directory (US, India, China, UK, JP, KR)
    │   ├── startupsDirectory.js              # Global Startups directory across 6 hubs
    │   └── jobPortalsConfig.js               # 35+ companies (Indian Tech, Global Big Tech, Indian IT, AI)
    ├── components/
    │   ├── BrandLogo.jsx                     # <BrandLogo /> with /nous-logo.png & SVG prism fallback
    │   ├── Sidebar.jsx                       # Desktop sticky sidebar & mobile drawer
    │   ├── TopBar.jsx                        # Global filter input, Ctrl+K trigger, freshness line, Refresh, Settings
    │   ├── DailyRadarTab.jsx                 # Today/Live vs Past 1 Week Report, Explore Articles, Charts
    │   ├── DiscoveryTab.jsx                  # Multi-source feed, KPI strip, 7 sub-tabs, filters, clusters
    │   ├── ArticleReaderView.jsx             # Slide-over GFM Markdown reader, TOC, SmartArticleImage, .md export
    │   ├── AiLabsTab.jsx                     # Country-wise AI Labs directory + live lab news & X mentions
    │   ├── ResearchPapersTab.jsx             # arXiv + HF Daily Papers feed with Easy Summary
    │   ├── FoundersSocialsTab.jsx            # 50 AI leaders, Dual X-API quota pacing, >240c collapse
    │   ├── LayoffsHiringTab.jsx              # ATS role counts, HN skills chart, layoff alerts, Monthly Brief
    │   ├── StartupsTab.jsx                   # Startups Directory + Live MNC & Startup Jobs toggle
    │   ├── LiveJobsView.jsx                  # 35+ portals, City/WorkMode/Exp/Role filters, Paste Career URL
    │   ├── PlaceholderViews.jsx              # Saved / Bookmarks view
    │   ├── EasySummaryBox.jsx                # Reusable Simple/Original toggle + VerifiedFactBadge
    │   ├── VerifiedFactBadge.jsx             # >=90% green badge / amber warning / hover breakdown
    │   ├── EntityDrawer.jsx                  # 70vw slide-over drawer for AI Labs & Startups
    │   ├── CommandPalette.jsx                # Ctrl+K / Cmd+K quick-jump modal
    │   ├── SettingsModal.jsx                 # Theme switcher, AI keys, X keys, RSS, Export/Import
    │   ├── DiscoverySettingsPanel.jsx        # Source health table, custom RSS, taxonomy & weight sliders
    │   ├── DensityToggle.jsx                 # Cards | Compact view toggle
    │   ├── EmptyStateCard.jsx                # Reusable empty state card
    │   └── ErrorBoundary.jsx                 # Section & root error recovery card
    ├── services/
    │   ├── articlesDB.js                     # IndexedDB wrapper (articles + syncCheckpoints)
    │   ├── articleDeduplicator.js            # Canonical URL normalization & 48h Jaccard/Dice clustering
    │   ├── articleRanker.js                  # Taxonomy classification, credibility & 5-factor scoring
    │   ├── articleSyncManager.js             # Staggered sync, bounded concurrency, exponential backoff
    │   ├── articleMarkdownFormatter.js       # 2-layer Free LLM + deterministic Markdown formatter
    │   ├── articleAdapters/                  # 7 isolated adapters + proxyClient.js
    │   └── __tests__/                        # Vitest suites (discoveryEngine + articleReaderAndGrouping)
    └── utils/
        ├── settingsStorage.js                # Load/save/merge/export/import settings + live OR models
        ├── dataFetcher.js                    # RSS, arXiv, HF Daily Papers, HN Algolia fetchers
        ├── aiAnalyzer.js                     # Local + BYOK Radar report & STRICT_FACTUAL_CONTRACT
        ├── factVerifier.js                   # Deterministic + citation span verification (>=90% badge)
        ├── easySummarizer.js                 # Dual-mode Easy Summary engine (easy_summaries_cache)
        ├── cleanMarkdownFormatter.js         # Clean MD formatter helper
        ├── radarGrouping.js                  # 7-day filter, subject categories, local/AI weekly brief
        ├── xProviderManager.js               # Dual X-API failover (Bright Data -> Weir) & 5h pacing
        ├── aiTweetFilter.js                  # AI-topic tweet relevance filter
        ├── hiringRadar.js                    # Greenhouse/Lever/HN Who's Hiring + layoff feeds
        ├── jobsFetcher.js                    # Multi-ATS job adapters, City/WorkMode/Exp extractors
        └── portalUrlParser.js                # Paste Career URL ATS auto-detector
```

### 3.2 Three-Layer UI Hierarchy
1. **Layer 1 — Global Navigation & Command Header:** Sticky left `Sidebar` (`w-64`, collapsible mobile drawer below `lg`), sticky `TopBar` (`h-16`) with global search, `⌘K` Command Palette trigger, freshness indicator, `Refresh Data`, and `Settings`.
2. **Layer 2 — Summary KPI Strips & Sticky Filter Bars:** `tabular-nums` KPI tiles with fixed `min-h` to avoid CLS, sub-tab strips (`overflow-x-auto no-scrollbar` on mobile), and `sticky top-0 z-10 backdrop-blur-md` filter bars.
3. **Layer 3 — Feed Cards, Slide-Over Drawers & Full-Screen Reader:** Off-screen cards (`idx >= 6`) apply `.deferred-card` (`content-visibility: auto; contain-intrinsic-size: auto none auto 170px`), paired with `70vw` `EntityDrawer` and `82vw` `ArticleReaderView` overlays using `.drawer-scroll-contain` (`overscroll-behavior: contain`).

### 3.3 UI Themes, Density, Responsiveness & Shortcuts
- **5 Semantic CSS Variable Themes (`src/styles/themes.css`):**
  1. `linear-zinc` (Default Dark): `#09090b` canvas, `#121216` surface, `#06b6d4` cyan accent, `12px` card radius.
  2. `obsidian-amber` (Terminal Dark): `#050505` canvas, `#0f0f12` surface, `#f59e0b` amber & `#10b981` emerald accents, `4px` sharp corners, monospace `.tabular-nums`.
  3. `editorial-paper` (Warm Light): `#f7f6f2` alabaster canvas, `#ffffff` surface, `#15803d` forest green accent, `10px` radius.
  4. `midnight-bento` (Slate Dark): `#0b1120` canvas, `#151e32` surface, `#2dd4bf` mint teal accent, `16px` radius.
  5. `swiss-mono` (High-Contrast Light): `#f4f4f5` canvas, `#ffffff` surface, `#2563eb` signal blue accent, `1.5px` `#09090b` borders, `6px` radius, `box-shadow: none`.
- **Density Toggle:** `Cards` vs `Compact` persisted in `ai_tech_intel_ui_prefs_v1`.
- **Keyboard Shortcuts:** `Ctrl+K` / `Cmd+K` toggles `CommandPalette` (with `ArrowUp`/`ArrowDown`/`Enter`/`Esc`); `Esc` closes `SettingsModal`, `EntityDrawer`, and `ArticleReaderView`.

---

## Section 4: Deep-Dive Feature-by-Feature Engineering Breakdown (All 8 Modules)

### 4.1 Daily Career Radar
- **(a) Purpose:** Executive daily and weekly synthesis of capability shifts, rising skills, and top-discussed stories with subject-grouped exploration.
- **(b) Files:** `src/components/DailyRadarTab.jsx`, `src/utils/aiAnalyzer.js`, `src/utils/radarGrouping.js`.
- **(c) How It Works:**
  1. Toggles between **`Today / Live`** and **`Past 1 Week Report`** (`filterLast7DaysArticles` across `intelData` + `discoveryArticles` from IndexedDB).
  2. Displays 4 KPI tiles, 3 executive cards (`Real Shift vs. Hype`, `Skills & Stack Rising`, `One Actionable Takeaway This Week` — or 7-day equivalents `Biggest Weekly Shifts`, `Most Active Categories This Week`, `Weekly Builder Takeaway`), a Recharts horizontal `BarChart`, and **Top 5 Most-Discussed Stories**.
  3. Below, **Explore Articles** provides real-time search and groups articles into 7 content-based categories (`AI Models & Launches`, `AI Agents & Workflows`, `Infra, GPUs & Hardware`, `Data & Software Engineering`, `Startups, Funding & Business`, `Research & Papers`, `Open Source & DevTools`) with collapsible headers. Clicking any story or card opens `ArticleReaderView`.
- **(d) Edge Cases & Fallbacks:** Works in 100% Free Local Mode (`runLocalAnalysis` / `buildLocalWeeklySummary`) with zero API key; optional BYOK AI Weekly Brief caches for 24h in `ai_tech_intel_weekly_brief_v1`.

### 4.2 Discovery (Real-Time Tech & Business Article Engine)
- **(a) Purpose:** Zero-cost, multi-source real-time article aggregation with deduplication, story clustering, and configurable ranking.
- **(b) Files:** `src/components/DiscoveryTab.jsx`, `src/components/DiscoverySettingsPanel.jsx`, `src/services/articlesDB.js`, `src/services/articleDeduplicator.js`, `src/services/articleRanker.js`, `src/services/articleSyncManager.js`, `src/services/articleAdapters/*`.
- **(c) How It Works:**
  1. Runs 7 isolated adapters via `/api/articles-proxy`: **Hacker News API** (bounded concurrency 6), **HN Algolia**, **Google News RSS** (Search RSS + Bing News RSS failover), **GDELT Doc 2.0** (throttled 5s spacing + 6h retry), **DEV Community** (5 tags), **arXiv** (`cs.AI`, `cs.LG`, `cs.CL`), and **Official Publisher RSS** (11 verified feeds + custom HTTPS feeds with `ETag`/`If-None-Match`).
  2. Deduplicates by canonical URL and clusters similar titles (`>= 0.78` within 48h) into `relatedArticleIds`.
  3. Renders 6 `tabular-nums` KPIs, 7 sub-tabs (`All Articles`, `Trending`, `Latest`, `Technology`, `Business`, `Research Papers`, `Bookmarks`), sticky multi-filter/sort bar, 25/page pagination, and expandable **Related Coverage (N)** drawers.
- **(d) Edge Cases & Fallbacks:** One failing adapter records `status: 'error'` and `lastError` in `syncCheckpoints` with exponential backoff, never blocking other sources; missing popularity defaults to neutral `50`; non-blocking error banner links to Settings logs.

### 4.3 In-App Markdown Article Reader & Smart Image Pipeline
- **(a) Purpose:** Distraction-free, Notion/Linear-grade Markdown reader with image quality filtering and 2-layer AI beautification.
- **(b) Files:** `src/components/ArticleReaderView.jsx`, `src/services/articleMarkdownFormatter.js`, `worker/articleExtractor.js`, `worker/index.js`.
- **(c) How It Works:**
  1. Opens on article click, checks `sessionStorage` (`article_reader_md_cache_v2`), or calls `POST /api/article-reader` to convert cleaned `<article>`/`<main>` HTML into GFM Markdown (`title`, `publisher`, `byline`, `publishedAt`, `readingTimeMinutes`, `leadImage`, `markdown`, `headings`).
  2. Immediately applies deterministic `formatRuleBasedMarkdown` (`0ms`), then optionally runs `formatArticleWithFreeLlm` (`temperature: 0.1`, `max_tokens: 2500`, cached permanently in `formatted_articles_md_v1`).
  3. Renders with `react-markdown` + `remark-gfm`, 2px sticky scroll progress bar, collapsible **On This Page** TOC (for 3+ `##` headings), `[ Formatted | Original | Raw .md ]` switcher, `Copy .md`, `Download .md` (with `*Curated via Nous*`), and `<SmartArticleImage />` (rejecting `.svg`/`.ico`/junk patterns and hiding `naturalWidth < 320 || naturalHeight < 160`).
- **(d) Edge Cases & Fallbacks:** If a publisher blocks extraction (Cloudflare/paywall), displays the RSS/HN excerpt, auto-generated local `<EasySummaryBox />`, and `"Open Original Article"` button. Optional Pexels landscape photo fallback caches for 24h when `settings.pexelsApiKey` is set.

### 4.4 AI Labs & Big Tech Directory
- **(a) Purpose:** Country-wise frontier AI lab intelligence across US, India, China, UK, Japan, and South Korea.
- **(b) Files:** `src/components/AiLabsTab.jsx`, `src/constants/aiLabsDirectory.js`, `src/components/EntityDrawer.jsx`.
- **(c) How It Works:** Filters `AI_LABS_DIRECTORY` (plus user-added `customLabs`) by country, matches live RSS/arXiv/X mentions per lab, and opens a `70vw` `EntityDrawer` with lab KPIs, focus, and affiliated X handles.
- **(d) Edge Cases & Fallbacks:** Gracefully displays directory metadata even when offline or before RSS sync completes.

### 4.5 Research & Papers
- **(a) Purpose:** Real-time AI research paper tracking from arXiv and Hugging Face Daily Papers.
- **(b) Files:** `src/components/ResearchPapersTab.jsx`, `src/utils/dataFetcher.js`, `src/components/EasySummaryBox.jsx`.
- **(c) How It Works:** Fetches `export.arxiv.org` (`cs.AI`, `cs.LG`, `cs.CL`) and `huggingface.co/api/daily_papers`, renders expandable abstracts, bookmarks, and on-demand `<EasySummaryBox />` plain-English breakdowns.
- **(d) Edge Cases & Fallbacks:** Falls back to cached `ai_tech_intel_radar_cache_v1` if network requests fail.

### 4.6 Founders & Socials
- **(a) Purpose:** High-signal X (Twitter) intelligence from 50 tracked AI CEOs, researchers, builders, and curators.
- **(b) Files:** `src/components/FoundersSocialsTab.jsx`, `src/utils/xProviderManager.js`, `src/utils/aiTweetFilter.js`.
- **(c) How It Works:**
  1. Uses Dual X-API failover (**Bright Data → Weir**) via `/api/x-proxy`, with `FIVE_HOURS_MS` quota pacing, monthly auto-reset on the 1st, sticky failover on quota/402/429 errors, and delta fetching (`latestCycleId`).
  2. Filters tweets through `filterAiTweets` (`strictAiFilter` + `customAiKeywords`), auto-collapses tweets `> 240` characters with `Read Full Tweet` + `Easy Summary`, and renders `VerifiedFactBadge`.
- **(d) Edge Cases & Fallbacks:** Renders demo/cached tweets cleanly when no X API key is configured, and shows quota countdown timers.

### 4.7 Startups & Live MNC/Startup Jobs
- **(a) Purpose:** Global startups directory (6 hubs, P&L/funding/GTM) + live job aggregator across 35+ Indian & Global companies.
- **(b) Files:** `src/components/StartupsTab.jsx`, `src/components/LiveJobsView.jsx`, `src/constants/startupsDirectory.js`, `src/constants/jobPortalsConfig.js`, `src/utils/jobsFetcher.js`, `src/utils/portalUrlParser.js`.
- **(c) How It Works:**
  1. **Live Jobs** aggregates 35+ portals across `Indian Tech & Startups`, `Global Big Tech MNCs`, `Indian IT & Consulting MNCs`, and `Global AI Startups` via ATS adapters (**Greenhouse**, **Lever**, **Ashby**, **SmartRecruiters**, **Workday**) proxied through `/api/jobs-proxy`.
  2. Extracts City, Work Mode (`Remote`/`Hybrid`/`On-site`), and Experience (`Intern`, `0–2 yrs`, `2–5 yrs`, `5+ yrs`), supports Custom Role Pills (`+ Add Role`), `All Jobs | Group by Company` views, and **Paste Career URL** (`parseCareerPortalUrl`) auto-detection.
- **(d) Edge Cases & Fallbacks:** Official/Workday portals that block API scraping gracefully link to `buildOfficialPortalSearchUrl()` (`companyPortalUrl`); results cache in `jobs_cache_v2` for 6 hours.

### 4.8 Layoffs & Hiring Radar + Unified Bookmarks + Hallucination Optimizer
- **(a) Purpose:** Hiring velocity & layoff tracking, unified bookmarking, and factual grounding across AI outputs.
- **(b) Files:** `src/components/LayoffsHiringTab.jsx`, `src/utils/hiringRadar.js`, `src/components/PlaceholderViews.jsx`, `src/utils/factVerifier.js`, `src/components/VerifiedFactBadge.jsx`.
- **(c) How It Works:**
  1. **Layoffs & Hiring Radar** combines Greenhouse/Lever open role counts, HN *"Who is hiring?"* skill extraction, weekly snapshots, and layoff RSS alerts (`TechCrunch`, `Economic Times Tech`, `Reuters Tech`) with optional Monthly Market Report generation.
  2. **Hallucination Optimizer** enforces `STRICT_FACTUAL_CONTRACT` (`temperature: 0.1`, verbatim `citedSpans`) and runs `verifyAiSummary` / `scorePrimaryItem`; items scoring `>= 90%` display the green `<VerifiedFactBadge />`.
- **(d) Edge Cases & Fallbacks:** If an AI summary fails span verification in `strictMode`, `factVerifier.js` substitutes the deterministic local fallback text.

---

## Section 5: Cloudflare Worker Edge Proxy & Security Reference (`worker/index.js`)

### 5.1 API Route Specification

| Route | Methods | Purpose | Timeout | Allowlist / Validation |
| :--- | :--- | :--- | :--- | :--- |
| `/api/articles-proxy` | `POST`, `OPTIONS` | Free article RSS & JSON ingestion | 8s default / 18s for `api.gdeltproject.org` | Verified domains + `www.bing.com/news/search?format=rss` + `allowCustomRss` (GET only) |
| `/api/article-reader` | `POST`, `OPTIONS` | Server-side HTML → GFM Markdown extraction | 8s | Any public `https://` hostname (`isAllowedReaderUrl`) |
| `/api/jobs-proxy` | `POST`, `OPTIONS` | ATS job board JSON fetching | Worker default | `boards-api.greenhouse.io`, `api.lever.co`, `api.smartrecruiters.com`, `api.ashbyhq.com`, `*.myworkdayjobs.com` |
| `/api/x-proxy` | `POST`, `OPTIONS` | Dual X-API proxy | Worker default | `https://api.brightdata.com/`, `https://api.weirapp.io/` |

### 5.2 Request & Response Schemas
- **`POST /api/articles-proxy`**
  - Request: `{ targetUrl: string, method?: "GET"|"HEAD", headers?: Record<string,string>, allowCustomRss?: boolean }`
  - Response: Upstream body with `CORS_HEADERS`, `ETag`, `Last-Modified` (or `304 Not Modified`), or HTTP `403` / `{ ok: false, status, statusText }` on upstream error.
- **`POST /api/article-reader`**
  - Request: `{ url: string }`
  - Response: `{ ok: true, article: { title, publisher, byline, publishedAt, readingTimeMinutes, leadImage, markdown, headings, sourceUrl } }` or `{ ok: false, reason }`.
- **`POST /api/jobs-proxy` & `POST /api/x-proxy`**
  - Request: `{ targetUrl: string, method?: string, headers?: Record<string,string>, body?: any }`
  - Response: Upstream text/JSON + `x-credits-charged` header when present.

### 5.3 Security Controls
- **SSRF & Private-IP Blocking (`isPrivateOrBlockedHost`):** Rejects non-`https:` schemes (`http:`, `file:`), embedded credentials, `localhost`, `*.localhost`, `*.local`, `*.internal`, all raw IPv4 literals (including `127.*`, `10.*`, `172.16-31.*`, `192.168.*`, `169.254.*`, `0.*`), and raw IPv6 literals with **HTTP 403**.
- **XSS Sanitization:** `worker/articleExtractor.js` and `proxyClient.js` strip `<script>`, `<style>`, `<noscript>`, `<svg>`, `<nav>`, `<header>`, `<footer>`, `<aside>`, `<form>`, cookie banners, and `javascript:`/`vbscript:`/`data:` URLs before returning text or Markdown.
- **CORS Headers:** `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Authorization, If-None-Match, If-Modified-Since`, `Access-Control-Expose-Headers: ETag, Last-Modified`.

---

## Section 6: Data Storage Schemas (`IndexedDB` & `localStorage`)

### 6.1 IndexedDB (`ai_tech_intel_articles_db`, Version `1`)
- **Object Store `articles` (`keyPath: "id"`):**
  - Indexes: `canonicalUrl` (`unique: true`), `publishedAt`, `trendingScore` (`scores.trending`), `discoverySource`, `categories` (`multiEntry: true`).
  - Retention Policy: `pruneOldArticles({ maxAgeDays: 30, maxCount: 5000 })`.
  - Unified Article JSON Schema:
    ```json
    {
      "id": "string",
      "externalId": "string | null",
      "title": "string",
      "description": "string | null",
      "url": "https://...",
      "canonicalUrl": "https://...",
      "publisher": "string | null",
      "discoverySource": "hacker_news | hn_algolia | google_news | gdelt | dev_to | official_rss | arxiv",
      "author": "string | null",
      "publishedAt": "ISO-8601",
      "collectedAt": "ISO-8601",
      "updatedAt": "ISO-8601 | null",
      "categories": ["string"],
      "domainGroup": "Technology | Business | Both",
      "keywords": ["string"],
      "thumbnailUrl": "string | null",
      "language": "string | null",
      "country": "string | null",
      "popularity": { "score": "number | null", "comments": "number | null", "reactions": "number | null" },
      "scores": { "relevance": 0, "freshness": 0, "credibility": 0, "corroboration": 0, "trending": 0 },
      "relatedArticleIds": ["string"],
      "sourceType": "Primary Source | Independent Reporting | Research Preprint | Community Opinion | Unverified",
      "verificationStatus": "string",
      "contentStatus": "excerpt | headline_only"
    }
    ```
- **Object Store `syncCheckpoints` (`keyPath: "sourceId"`):** Stores `lastAttempt`, `lastSuccess`, `articlesCollected`, `lastBatchCount`, `requestCount`, `errorCount`, `lastError`, `status` (`idle | healthy | error`), `nextRun`, and `feedHttpCache`.

### 6.2 Complete Inventory of `localStorage` & `sessionStorage` Keys

| Storage | Key | Purpose |
| :--- | :--- | :--- |
| `localStorage` | `ai_tech_intel_radar_settings_v1` | Master settings (AI provider/keys, RSS feeds, company slugs, X config, `uiPreferences.theme`, `pexelsApiKey`, `discovery` config) |
| `localStorage` | `ai_tech_intel_ui_prefs_v1` | Card density (`cards` \| `compact`) |
| `localStorage` | `ai_tech_intel_radar_cache_v1` | Cached `aiLabs`, `researchPapers`, `builderSocials`, `lastUpdated` |
| `localStorage` | `ai_tech_intel_radar_bookmarks_v1` | Saved article/paper/job bookmarks |
| `localStorage` | `ai_tech_intel_radar_report_v1` | Cached Daily Career Radar report |
| `localStorage` | `ai_tech_intel_weekly_brief_v1` | 24h cached Past 1 Week AI Brief |
| `localStorage` | `ai_tech_intel_hiring_cache_v1` | Cached Layoffs & Hiring Radar boards/HN/articles |
| `localStorage` | `ai_tech_intel_hiring_snapshots_v1` | Weekly hiring volume snapshots |
| `localStorage` | `ai_tech_intel_monthly_report_v1` | Cached Monthly Market Report |
| `localStorage` | `ai_tech_intel_x_runtime_v1` | Dual X-API quota usage, sticky failover, `lastFetchedAt`, `tweetsByHandle` |
| `localStorage` | `jobs_cache_v2` | 6-hour cached Live MNC & Startup Jobs per company |
| `localStorage` | `ai_tech_intel_custom_roles_v1` | User-added Custom Role filter pills |
| `localStorage` | `easy_summaries_cache` | Permanent per-item Easy Summary cache |
| `localStorage` | `formatted_articles_md_v1` | Permanent formatted Markdown cache for In-App Reader |
| `localStorage` | `clean_markdown_cache_v1` | Clean MD formatter cache |
| `localStorage` | `article_reader_pexels_cache_v1` | 24h Pexels lead image fallback cache |
| `sessionStorage` | `article_reader_md_cache_v2` | Extracted Markdown article cache (up to 40 articles) |

### 6.3 Export / Import Backup Format (`nous-settings-backup.json`)
`exportSettingsJson(settings)` serializes `settings` to `nous-settings-backup.json`. `parseImportedSettings(jsonText)` runs `mergeWithDefaults()`, validating all fields, preserving legacy backup JSON files from earlier versions, and defaulting missing `discovery` or `uiPreferences.theme` fields safely.

---

## Section 7: Complete Interactive Button & Action Matrix

| UI Surface | Control / Button | Component / Handler | State / Network Action Triggered |
| :--- | :--- | :--- | :--- |
| **Sidebar** | 8 Navigation Tab Buttons | `Sidebar` → `onSelectTab(tab.id)` | Switches `activeTab` in `App.jsx`; closes mobile drawer |
| **Sidebar** | `Configure Sources & AI` | `Sidebar` → `onOpenSettings()` | Opens `SettingsModal` |
| **TopBar** | Global Filter Input / Clear `×` | `TopBar` → `onSearchChange` | Updates `searchQuery` across active tab |
| **TopBar** | `Search / Jump… ⌘K` | `TopBar` → `onOpenCommandPalette()` | Opens `CommandPalette` (`Ctrl+K` / `Cmd+K`) |
| **TopBar** | `Refresh Data` | `TopBar` → `refreshAllData()` | Fetches RSS, arXiv, HF, HN, and Hiring Radar concurrently |
| **TopBar** | `Settings` | `TopBar` → `onOpenSettings()` | Opens `SettingsModal` |
| **Daily Career Radar** | `Today / Live` \| `Past 1 Week Report` | `DailyRadarTab` → `setRadarMode` | Switches KPIs, 3-card strip, chart, and 7-day article filter |
| **Daily Career Radar** | `Generate Fresh Radar` / `Generate AI Weekly Brief` | `App.handleGenerateFreshRadar` / `generateWeeklyAiBrief` | Runs local or BYOK LLM synthesis + `factVerifier` |
| **Daily Career Radar** | Category Pills / Collapse Chevron / Story Card | `DailyRadarTab` → `onOpenArticle(story)` | Filters subject categories or opens `ArticleReaderView` |
| **Discovery** | `Sync All Sources` | `DiscoveryTab` → `triggerDiscoverySync(true)` | Forces all enabled adapters via `/api/articles-proxy` → IndexedDB |
| **Discovery** | 7 Sub-Tabs / Filters / `Min Score` / Pagination | `DiscoveryTab` | Client-side filtering, `applyPublisherDampening`, 25/page slice |
| **Discovery** | `Easy Summary` / `Related Coverage (N)` / Bookmark | `DiscoveryTab` → `generateEasySummary` / `toggleCluster` | Generates/toggles summary, expands cluster links, toggles bookmark |
| **Article Reader** | `Back` / `Esc` | `ArticleReaderView` → `onClose()` | Closes reader overlay and restores body scroll |
| **Article Reader** | `[ Formatted \| Original \| Raw .md ]` | `ArticleReaderView` → `setViewMode` | Switches between formatted GFM, raw extracted GFM, and `.md` source |
| **Article Reader** | `Beautify Article` / `Easy Summary` | `formatArticleWithFreeLlm` / `generateEasySummary` | Runs BYOK `temperature: 0.1` formatter or Easy Summary |
| **Article Reader** | `Copy .md` / `.md` Download / `Copy` (code) | `handleCopyMarkdown` / `handleDownloadMarkdown` | Copies YAML+Markdown (`*Curated via Nous*`) or downloads `{slug}.md` |
| **Article Reader** | `On This Page` Section Pills | `handleJumpToSection(id)` | Smoothly scrolls to `#id` heading inside reader |
| **Founders & Socials** | `Sync X Now` / `Read Full Tweet` / `Easy Summary` | `FoundersSocialsTab` → `runXRefresh(true)` | Calls Dual X-API (`/api/x-proxy`), expands >240c tweets |
| **Startups & Live Jobs** | `Directory` \| `Live Jobs` / `Sync Live Jobs` | `StartupsTab` / `LiveJobsView` → `syncLiveJobPortals` | Fetches 35+ ATS portals via `/api/jobs-proxy` → `jobs_cache_v2` |
| **Startups & Live Jobs** | `+ Add Role` / `Paste Career URL` | `LiveJobsView` → `testAndFetchCustomPortal` | Adds custom role pill or auto-detects ATS & saves custom portal |
| **Settings Modal** | 5 Theme Preview Cards | `SettingsModal` → `applyThemeToDocument` | Live-switches `data-theme` & saves `uiPreferences.theme` |
| **Settings Modal** | `Test Connection` / `Fetch Live :free Models` | `testProviderConnection` / `fetchOpenRouterFreeModels` | Validates AI key or loads live OpenRouter `:free` models |
| **Settings Modal** | `DiscoverySettingsPanel` Controls | `DiscoverySettingsPanel` | Toggles sources, edits intervals/custom RSS/taxonomy/weights, `Sync Now` |
| **Settings Modal** | `Export Settings` / `Import Settings` | `exportSettingsJson` / `parseImportedSettings` | Downloads `nous-settings-backup.json` or restores JSON backup |
