import { fetchHackerNewsArticles } from './hackerNewsAdapter';
import { fetchHnAlgoliaArticles } from './hnAlgoliaAdapter';
import { fetchGoogleNewsArticles } from './googleNewsAdapter';
import { fetchGdeltArticles } from './gdeltAdapter';
import { fetchDevToArticles } from './devToAdapter';
import { fetchArxivArticles } from './arxivAdapter';
import {
  DEFAULT_OFFICIAL_RSS_FEEDS,
  fetchOfficialRssArticles,
} from './officialRssAdapter';

export const ARTICLE_SOURCE_DEFINITIONS = [
  {
    id: 'hacker_news',
    name: 'Hacker News API',
    defaultIntervalMinutes: 10,
    fetcher: fetchHackerNewsArticles,
  },
  {
    id: 'hn_algolia',
    name: 'HN Algolia Search',
    defaultIntervalMinutes: 15,
    fetcher: fetchHnAlgoliaArticles,
  },
  {
    id: 'google_news',
    name: 'Google News RSS',
    defaultIntervalMinutes: 15,
    fetcher: fetchGoogleNewsArticles,
  },
  {
    id: 'gdelt',
    name: 'GDELT Doc 2.0',
    defaultIntervalMinutes: 15,
    fetcher: fetchGdeltArticles,
  },
  {
    id: 'dev_to',
    name: 'DEV Community',
    defaultIntervalMinutes: 30,
    fetcher: fetchDevToArticles,
  },
  {
    id: 'official_rss',
    name: 'Official Publisher RSS',
    defaultIntervalMinutes: 30,
    fetcher: fetchOfficialRssArticles,
  },
  {
    id: 'arxiv',
    name: 'arXiv Preprints',
    defaultIntervalMinutes: 60,
    fetcher: fetchArxivArticles,
  },
];

export {
  DEFAULT_OFFICIAL_RSS_FEEDS,
  fetchHackerNewsArticles,
  fetchHnAlgoliaArticles,
  fetchGoogleNewsArticles,
  fetchGdeltArticles,
  fetchDevToArticles,
  fetchOfficialRssArticles,
  fetchArxivArticles,
};
