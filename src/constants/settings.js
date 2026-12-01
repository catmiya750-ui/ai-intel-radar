import {
  DEFAULT_RANKING_WEIGHTS,
  DEFAULT_TAXONOMY,
} from '../services/articleRanker';

export const SETTINGS_STORAGE_KEY = 'ai_tech_intel_radar_settings_v1';

export const RSS_CATEGORIES = [
  'Frontier Labs',
  'Open-Source',
  'Hardware & Cloud',
  'Dev Tools',
  'Tech News',
  'Layoff News',
];

export const AI_PROVIDERS = [
  {
    id: 'free',
    name: 'Free / No-API Mode (Default)',
    description:
      'Uses local keyword extraction and rule-based summaries with zero API key needed.',
    badge: 'Zero Cost · Offline Ready',
  },
  {
    id: 'google',
    name: 'Google AI Studio (Free Tier)',
    description:
      'Connect your Gemini API key for deep synthesis and fast article summaries.',
    badge: 'Gemini API',
  },
  {
    id: 'groq',
    name: 'Groq (Free Tier)',
    description:
      'Ultra-fast inference via Groq OpenAI-compatible endpoint.',
    badge: 'OpenAI-Compatible',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free Models)',
    description:
      'Route requests to community :free models on OpenRouter.',
    badge: ':free Models',
  },
];

export const GOOGLE_MODELS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Reports & Deep Analysis)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Fast Summaries)' },
];

export const GROQ_MODELS = [
  { id: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile' },
  { id: 'llama-3.1-8b-instant', label: 'llama-3.1-8b-instant' },
  { id: 'qwen-qwq-32b', label: 'qwen-qwq-32b' },
  { id: 'gemma2-9b-it', label: 'gemma2-9b-it' },
];

export const OPENROUTER_MODELS = [
  { id: 'openrouter/free', label: 'openrouter/free (Auto Free Router)' },
  { id: 'google/gemma-4-31b:free', label: 'google/gemma-4-31b:free' },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    label: 'nvidia/nemotron-3-ultra-550b-a55b:free',
  },
];

export const DEFAULT_SETTINGS = {
  aiProvider: 'free',
  google: {
    apiKey: '',
    model: 'gemini-3.8-flash',
  },
  groq: {
    apiKey: '',
    model: 'llama-3.3-70b-versatile',
  },
  openrouter: {
    apiKey: '',
    model: 'openrouter/free',
  },
  rssFeeds: [
    {
      id: 'rss-openai',
      name: 'OpenAI Blog',
      url: 'https://openai.com/news/rss.xml',
      category: 'Frontier Labs',
    },
    {
      id: 'rss-deepmind',
      name: 'Google DeepMind Blog',
      url: 'https://deepmind.google/blog/rss.xml',
      category: 'Frontier Labs',
    },
    {
      id: 'rss-huggingface',
      name: 'Hugging Face Blog',
      url: 'https://huggingface.co/blog/feed.xml',
      category: 'Open-Source',
    },
    {
      id: 'rss-nvidia',
      name: 'NVIDIA Blog',
      url: 'https://blogs.nvidia.com/feed/',
      category: 'Hardware & Cloud',
    },
    {
      id: 'rss-mit-tech-review',
      name: 'MIT Technology Review',
      url: 'https://www.technologyreview.com/feed/',
      category: 'Tech News',
    },
    {
      id: 'rss-ars-technica',
      name: 'Ars Technica',
      url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
      category: 'Tech News',
    },
    {
      id: 'rss-techcrunch-ai',
      name: 'TechCrunch AI',
      url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
      category: 'Tech News',
    },
    {
      id: 'rss-langchain',
      name: 'LangChain Blog',
      url: 'https://blog.langchain.dev/rss/',
      category: 'Dev Tools',
    },
  ],
  companySlugs: [
    'anthropic',
    'scaleai',
    'vercel',
    'huggingface',
    'databricks',
    'stripe',
  ],
  xListUrl: '',
  customLabs: [],
  customStartups: [],
  customJobPortals: [],
  uiPreferences: {
    autoCollapseLongTweets: true,
    summaryStyle: 'simple',
    theme: 'linear-zinc',
  },
  pexelsApiKey: '',
  hallucinationOptimizer: {
    enabled: true,
    strictMode: false,
  },
  xProviders: {
    primaryProvider: 'brightdata',
    brightdata: {
      apiKey: '',
      endpoint:
        'https://api.brightdata.com/datasets/v3/scrape?dataset_id=gd_lwxkxvnf1cynvib9co&format=json&type=discover_new&discover_by=profile_url&limit_per_input=3',
      monthlyLimit: 500,
    },
    weir: {
      apiKey: '',
      endpoint: 'https://api.weirapp.io/v1/x/search',
      monthlyLimit: 500,
    },
    strictAiFilter: true,
    customAiKeywords: '',
    accounts: [
      // AI Lab CEOs & Leaders (1-13)
      { name: 'Sam Altman', handle: '@sama', category: 'AI Lab CEOs & Leaders', role: 'CEO, OpenAI; ChatGPT & frontier scaling' },
      { name: 'Dario Amodei', handle: '@DarioAmodei', category: 'AI Lab CEOs & Leaders', role: 'CEO, Anthropic; Claude & AI safety' },
      { name: 'Demis Hassabis', handle: '@demishassabis', category: 'AI Lab CEOs & Leaders', role: 'Co-founder, Google DeepMind; Nobel Laureate (AlphaFold)' },
      { name: 'Greg Brockman', handle: '@gdb', category: 'AI Lab CEOs & Leaders', role: 'President, OpenAI; scaling infra & demos' },
      { name: 'Mira Murati', handle: '@miramurati', category: 'AI Lab CEOs & Leaders', role: 'CEO, Thinking Machines Lab; ex-OpenAI CTO' },
      { name: 'Ilya Sutskever', handle: '@ilyasut', category: 'AI Lab CEOs & Leaders', role: 'Co-founder, Safe Superintelligence (SSI); deep learning pioneer' },
      { name: 'Clément Delangue', handle: '@ClementDelangue', category: 'AI Lab CEOs & Leaders', role: 'CEO, Hugging Face; open-source AI ecosystem' },
      { name: 'Arthur Mensch', handle: '@arthurmensch', category: 'AI Lab CEOs & Leaders', role: 'CEO, Mistral AI; open-weight frontier models' },
      { name: 'Aidan Gomez', handle: '@aidangomez', category: 'AI Lab CEOs & Leaders', role: 'CEO, Cohere; Transformer paper co-author' },
      { name: 'Sundar Pichai', handle: '@sundarpichai', category: 'AI Lab CEOs & Leaders', role: 'CEO, Google & Alphabet; full-stack Gemini rollout' },
      { name: 'Satya Nadella', handle: '@satyanadella', category: 'AI Lab CEOs & Leaders', role: 'CEO, Microsoft; Azure AI & enterprise Copilot' },
      { name: 'Elon Musk', handle: '@elonmusk', category: 'AI Lab CEOs & Leaders', role: 'Founder, xAI (Grok) & CEO, Tesla; compute & robotics' },
      { name: 'Aravind Srinivas', handle: '@AravSrinivas', category: 'AI Lab CEOs & Leaders', role: 'CEO, Perplexity; AI-native search' },
      // Core AI Researchers (14-27)
      { name: 'Andrej Karpathy', handle: '@karpathy', category: 'Core AI Researchers', role: 'Anthropic pre-training; nanoGPT & AI educator' },
      { name: 'Yann LeCun', handle: '@ylecun', category: 'Core AI Researchers', role: 'Founder, AMI Labs; Turing Laureate & world models' },
      { name: 'Geoffrey Hinton', handle: '@geoffreyhinton', category: 'Core AI Researchers', role: 'Nobel & Turing Laureate; deep learning pioneer' },
      { name: 'Yoshua Bengio', handle: '@Yoshua_Bengio', category: 'Core AI Researchers', role: 'Founder, Mila; Turing Laureate & AI safety' },
      { name: 'Fei-Fei Li', handle: '@drfeifei', category: 'Core AI Researchers', role: 'CEO, World Labs & Stanford HAI; ImageNet & spatial AI' },
      { name: 'Jeff Dean', handle: '@JeffDean', category: 'Core AI Researchers', role: 'Chief Scientist, Google DeepMind; TensorFlow & MapReduce' },
      { name: 'François Chollet', handle: '@fchollet', category: 'Core AI Researchers', role: 'Co-founder, Ndea; Keras & ARC-AGI benchmark' },
      { name: 'Jim Fan', handle: '@DrJimFan', category: 'Core AI Researchers', role: 'Robotics Lead, NVIDIA; physical AI & embodied agents' },
      { name: 'Ashish Vaswani', handle: '@ashishvaswani', category: 'Core AI Researchers', role: 'CEO, Essential AI; lead author of Transformer paper' },
      { name: 'Lilian Weng', handle: '@lilianweng', category: 'Core AI Researchers', role: "AI researcher & Lil'Log author; agents & safety" },
      { name: 'Tri Dao', handle: '@tri_dao', category: 'Core AI Researchers', role: 'Chief Scientist, Together AI; creator of FlashAttention' },
      { name: 'Tim Dettmers', handle: '@Tim_Dettmers', category: 'Core AI Researchers', role: 'ML researcher; creator of bitsandbytes & QLoRA' },
      { name: 'Christopher Manning', handle: '@chrmanning', category: 'Core AI Researchers', role: 'Director, Stanford AI Lab; foundational NLP' },
      { name: 'Pieter Abbeel', handle: '@pabbeel', category: 'Core AI Researchers', role: 'UC Berkeley & Covariant; deep RL & robotics' },
      // AI Engineers & Builders (28-40)
      { name: 'Soumith Chintala', handle: '@soumithchintala', category: 'AI Engineers & Builders', role: 'CTO, Thinking Machines Lab; PyTorch co-creator' },
      { name: 'Georgi Gerganov', handle: '@ggerganov', category: 'AI Engineers & Builders', role: 'Creator of llama.cpp & GGML; local LLM inference' },
      { name: 'Simon Willison', handle: '@simonw', category: 'AI Engineers & Builders', role: 'Django co-creator; hands-on LLM tools & security' },
      { name: 'Boris Cherny', handle: '@bcherny', category: 'AI Engineers & Builders', role: 'Creator of Claude Code at Anthropic; agentic coding' },
      { name: 'Logan Kilpatrick', handle: '@OfficialLoganK', category: 'AI Engineers & Builders', role: 'Product Lead, Google AI Studio & Gemini API' },
      { name: 'Alex Albert', handle: '@alexalbert__', category: 'AI Engineers & Builders', role: 'Head of Claude Relations, Anthropic; prompting & tools' },
      { name: 'Harrison Chase', handle: '@hwchase17', category: 'AI Engineers & Builders', role: 'CEO, LangChain; AI agent orchestration' },
      { name: 'Chip Huyen', handle: '@chipro', category: 'AI Engineers & Builders', role: 'Author of AI Engineering; production ML systems' },
      { name: 'Hamel Husain', handle: '@HamelHusain', category: 'AI Engineers & Builders', role: 'Applied ML engineer; LLM evals & fine-tuning' },
      { name: 'Jason Liu', handle: '@jxnlco', category: 'AI Engineers & Builders', role: 'Creator of Instructor; structured outputs & RAG' },
      { name: 'Eugene Yan', handle: '@eugeneyan', category: 'AI Engineers & Builders', role: 'Senior Applied Scientist, Amazon; ML system design' },
      { name: 'Jeremy Howard', handle: '@jeremyphoward', category: 'AI Engineers & Builders', role: 'Co-founder, fast.ai & Answer.AI; practical deep learning' },
      { name: 'Sasha Rush', handle: '@srush_nlp', category: 'AI Engineers & Builders', role: 'Cornell & Hugging Face; reproducible ML & open-source' },
      // Paper Curators & Strategy (41-50)
      { name: 'Andrew Ng', handle: '@AndrewYNg', category: 'Paper Curators & Strategy', role: 'Founder, DeepLearning.AI; agentic workflows & education' },
      { name: 'Sebastian Raschka', handle: '@rasbt', category: 'Paper Curators & Strategy', role: 'ML researcher & LLM book author; paper breakdowns' },
      { name: 'Nathan Lambert', handle: '@natolambert', category: 'Paper Curators & Strategy', role: 'Author of Interconnects; post-training & open models' },
      { name: 'AK', handle: '@_akhaliq', category: 'Paper Curators & Strategy', role: 'Hugging Face; daily arXiv papers & open-source demos' },
      { name: 'Shawn "swyx" Wang', handle: '@swyx', category: 'Paper Curators & Strategy', role: 'Co-founder, Latent Space; AI Engineer ecosystem' },
      { name: 'Ethan Mollick', handle: '@emollick', category: 'Paper Curators & Strategy', role: 'Wharton professor; empirical AI & workplace impact' },
      { name: 'Sarah Guo', handle: '@saranormous', category: 'Paper Curators & Strategy', role: 'Founder, Conviction VC; AI startup funding signals' },
      { name: 'Kai-Fu Lee', handle: '@kaifulee', category: 'Paper Curators & Strategy', role: 'CEO, 01.AI; global & China AI ecosystem' },
      { name: 'Elvis Saravia', handle: '@omarsar0', category: 'Paper Curators & Strategy', role: 'Founder, DAIR.AI; weekly AI papers & agent guides' },
      { name: 'Gary Marcus', handle: '@GaryMarcus', category: 'Paper Curators & Strategy', role: 'NYU Professor Emeritus; AI skeptic & timeline checks' },
    ],
  },
  discovery: {
    sources: {
      hacker_news: { enabled: true, intervalMinutes: 10 },
      hn_algolia: { enabled: true, intervalMinutes: 15 },
      google_news: { enabled: true, intervalMinutes: 15 },
      gdelt: { enabled: true, intervalMinutes: 15 },
      dev_to: { enabled: true, intervalMinutes: 30 },
      official_rss: { enabled: true, intervalMinutes: 30 },
      arxiv: { enabled: true, intervalMinutes: 60 },
    },
    customRssFeeds: [],
    taxonomy: DEFAULT_TAXONOMY,
    rankingWeights: DEFAULT_RANKING_WEIGHTS,
  },
};

export const X_HANDLE_CATEGORIES = [
  'AI Lab CEOs & Leaders',
  'Core AI Researchers',
  'AI Engineers & Builders',
  'Paper Curators & Strategy',
];

export const BUILDER_RSS_FEEDS = [
  {
    id: 'builder-simon-willison',
    name: 'Simon Willison',
    url: 'https://simonwillison.net/atom/everything/',
    category: 'Builder Blog',
  },
  {
    id: 'builder-sebastian-raschka',
    name: 'Ahead of AI (Sebastian Raschka)',
    url: 'https://magazine.sebastianraschka.com/feed',
    category: 'Substack',
  },
  {
    id: 'builder-nathan-lambert',
    name: 'Interconnects (Nathan Lambert)',
    url: 'https://www.interconnects.ai/feed',
    category: 'Substack',
  },
];

