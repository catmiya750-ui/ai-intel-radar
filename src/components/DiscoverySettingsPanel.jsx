import { useMemo, useState } from 'react';
import {
  Compass,
  RefreshCw,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { ARTICLE_SOURCE_DEFINITIONS } from '../services/articleAdapters';
import {
  DEFAULT_RANKING_WEIGHTS,
  DEFAULT_TAXONOMY,
  normalizeWeights,
} from '../services/articleRanker';

export default function DiscoverySettingsPanel({
  settings,
  onUpdateSettings,
  checkpoints = {},
  isSyncing = false,
  onSyncSources,
}) {
  const discovery = settings.discovery || {
    sources: {},
    customRssFeeds: [],
    taxonomy: DEFAULT_TAXONOMY,
    rankingWeights: DEFAULT_RANKING_WEIGHTS,
  };

  const [rssName, setRssName] = useState('');
  const [rssUrl, setRssUrl] = useState('');
  const [rssDomain, setRssDomain] = useState('Technology');
  const [rssError, setRssError] = useState('');

  const [selectedGroup, setSelectedGroup] = useState('Technology');
  const taxonomyCategories = useMemo(
    () => Object.keys(discovery.taxonomy?.[selectedGroup] || {}),
    [discovery.taxonomy, selectedGroup]
  );
  const [selectedCategory, setSelectedCategory] = useState(
    () => Object.keys(DEFAULT_TAXONOMY.Technology)[0]
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showErrorLogs, setShowErrorLogs] = useState(false);

  const activeCategory = taxonomyCategories.includes(selectedCategory)
    ? selectedCategory
    : taxonomyCategories[0] || '';

  const currentKeywordsText = (
    discovery.taxonomy?.[selectedGroup]?.[activeCategory] || []
  ).join(', ');

  const normalizedWeights = useMemo(
    () => normalizeWeights(discovery.rankingWeights || DEFAULT_RANKING_WEIGHTS),
    [discovery.rankingWeights]
  );

  const updateDiscovery = (patch) => {
    onUpdateSettings({
      ...settings,
      discovery: {
        ...discovery,
        ...patch,
      },
    });
  };

  const handleToggleSource = (sourceId) => {
    const prev = discovery.sources?.[sourceId] || {};
    updateDiscovery({
      sources: {
        ...(discovery.sources || {}),
        [sourceId]: {
          ...prev,
          enabled: prev.enabled === false,
        },
      },
    });
  };

  const handleIntervalChange = (sourceId, minutes) => {
    const val = Math.max(5, Math.min(1440, Number(minutes) || 15));
    const prev = discovery.sources?.[sourceId] || {};
    updateDiscovery({
      sources: {
        ...(discovery.sources || {}),
        [sourceId]: {
          ...prev,
          intervalMinutes: val,
        },
      },
    });
  };

  const handleAddCustomRss = () => {
    setRssError('');
    try {
      const parsed = new URL(rssUrl.trim());
      if (parsed.protocol !== 'https:') {
        setRssError('Only HTTPS RSS URLs are allowed.');
        return;
      }
      const next = [
        ...(discovery.customRssFeeds || []),
        {
          id: `custom-rss-${Date.now()}`,
          name: rssName.trim() || parsed.hostname,
          url: parsed.toString(),
          domainGroup: rssDomain,
          enabled: true,
        },
      ];
      updateDiscovery({ customRssFeeds: next });
      setRssName('');
      setRssUrl('');
    } catch {
      setRssError('Please enter a valid HTTPS URL.');
    }
  };

  const handleKeywordsChange = (value) => {
    if (!activeCategory) return;
    const list = value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    updateDiscovery({
      taxonomy: {
        ...(discovery.taxonomy || DEFAULT_TAXONOMY),
        [selectedGroup]: {
          ...(discovery.taxonomy?.[selectedGroup] || {}),
          [activeCategory]: list,
        },
      },
    });
  };

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    updateDiscovery({
      taxonomy: {
        ...(discovery.taxonomy || DEFAULT_TAXONOMY),
        [selectedGroup]: {
          ...(discovery.taxonomy?.[selectedGroup] || {}),
          [name]: [name.toLowerCase()],
        },
      },
    });
    setSelectedCategory(name);
    setNewCategoryName('');
  };

  const handleWeightChange = (key, rawPercent) => {
    const val = Math.max(0, Math.min(100, Number(rawPercent) || 0)) / 100;
    updateDiscovery({
      rankingWeights: {
        ...(discovery.rankingWeights || DEFAULT_RANKING_WEIGHTS),
        [key]: val,
      },
    });
  };

  const errorEntries = Object.values(checkpoints || {}).filter(
    (c) => c?.lastError
  );

  return (
    <section className="space-y-4 rounded-xl bg-zinc-900/60 border border-zinc-800 p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-zinc-100">
            Article Discovery Engine (100% Free Sources)
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {errorEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setShowErrorLogs((v) => !v)}
              className="text-xs text-rose-300 hover:text-rose-200 underline cursor-pointer"
            >
              {showErrorLogs ? 'Hide Error Logs' : `Error Logs (${errorEntries.length})`}
            </button>
          )}
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => onSyncSources?.(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync Now
          </button>
        </div>
      </div>

      {/* Sources Health Table */}
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-950 text-zinc-400 border-b border-zinc-800">
            <tr>
              <th className="px-3 py-2 font-medium">Source</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Interval (min)</th>
              <th className="px-3 py-2 font-medium text-right">Collected</th>
              <th className="px-3 py-2 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/80 bg-zinc-900/40">
            {ARTICLE_SOURCE_DEFINITIONS.map((def) => {
              const cfg = discovery.sources?.[def.id] || {};
              const enabled = cfg.enabled !== false;
              const interval = cfg.intervalMinutes || def.defaultIntervalMinutes;
              const cp = checkpoints[def.id];
              return (
                <tr key={def.id}>
                  <td className="px-3 py-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => handleToggleSource(def.id)}
                        className="accent-emerald-500"
                      />
                      <span className="font-medium text-zinc-200">{def.name}</span>
                    </label>
                  </td>
                  <td className="px-3 py-2">
                    {cp?.status === 'error' ? (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <AlertCircle className="h-3 w-3" />
                        Error ({cp.errorCount || 1})
                      </span>
                    ) : cp?.status === 'healthy' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Healthy
                      </span>
                    ) : (
                      <span className="text-zinc-500">Idle</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={5}
                      max={1440}
                      value={interval}
                      onChange={(e) => handleIntervalChange(def.id, e.target.value)}
                      className="w-16 rounded bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs tabular-nums text-zinc-200"
                    />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-zinc-300">
                    {cp?.articlesCollected ?? 0}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => onSyncSources?.([def.id])}
                      className="rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 cursor-pointer"
                    >
                      Sync
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showErrorLogs && errorEntries.length > 0 && (
        <div className="rounded-lg bg-zinc-950 border border-rose-500/30 p-3 space-y-1.5 text-[11px] text-rose-200">
          {errorEntries.map((c) => (
            <div key={c.sourceId}>
              <strong>{c.name || c.sourceId}:</strong> {c.lastError}
            </div>
          ))}
        </div>
      )}

      {/* Custom RSS Feed Form */}
      <div className="space-y-2 pt-2 border-t border-zinc-800/80">
        <div className="text-xs font-semibold text-zinc-200">
          Add Custom HTTPS RSS Feed
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={rssName}
            onChange={(e) => setRssName(e.target.value)}
            placeholder="Publisher Name"
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100"
          />
          <input
            type="url"
            value={rssUrl}
            onChange={(e) => setRssUrl(e.target.value)}
            placeholder="https://example.com/feed.xml"
            className="sm:col-span-2 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100"
          />
          <div className="flex gap-1.5">
            <select
              value={rssDomain}
              onChange={(e) => setRssDomain(e.target.value)}
              className="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs text-zinc-200"
            >
              <option value="Technology">Tech</option>
              <option value="Business">Business</option>
              <option value="Both">Both</option>
            </select>
            <button
              type="button"
              onClick={handleAddCustomRss}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-zinc-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
        {rssError && <p className="text-[11px] text-rose-400">{rssError}</p>}

        {(discovery.customRssFeeds || []).length > 0 && (
          <div className="space-y-1">
            {discovery.customRssFeeds.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/80 border border-zinc-800 px-2.5 py-1.5 text-xs"
              >
                <span className="truncate text-zinc-300">
                  <strong>{f.name}</strong> ({f.domainGroup}) &middot; {f.url}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateDiscovery({
                      customRssFeeds: discovery.customRssFeeds.filter(
                        (x) => x.id !== f.id
                      ),
                    })
                  }
                  className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                  aria-label="Remove custom RSS feed"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Categories / Keywords Editor */}
      <div className="space-y-2 pt-2 border-t border-zinc-800/80">
        <div className="text-xs font-semibold text-zinc-200">
          Taxonomy Categories &amp; Keywords
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="Technology">Technology</option>
            <option value="Business">Business</option>
          </select>

          <select
            value={activeCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            {taxonomyCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category..."
              className="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-100 cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
        <input
          type="text"
          value={currentKeywordsText}
          onChange={(e) => handleKeywordsChange(e.target.value)}
          placeholder="Comma-separated keywords for selected category..."
          className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200"
        />
      </div>

      {/* Ranking Weight Sliders */}
      <div className="space-y-2 pt-2 border-t border-zinc-800/80">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-200">
            Ranking Weights (Auto-Normalized to 100%)
          </span>
          <button
            type="button"
            onClick={() =>
              updateDiscovery({ rankingWeights: { ...DEFAULT_RANKING_WEIGHTS } })
            }
            className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
          {[
            ['relevance', 'Relevance'],
            ['freshness', 'Freshness'],
            ['popularity', 'Popularity'],
            ['credibility', 'Credibility'],
            ['corroboration', 'Multi-source coverage'],
          ].map(([key, label]) => {
            const rawVal = Math.round(
              ((discovery.rankingWeights?.[key] ?? DEFAULT_RANKING_WEIGHTS[key]) || 0) *
                100
            );
            const normPct = Math.round((normalizedWeights[key] || 0) * 100);
            return (
              <div
                key={key}
                className="rounded-lg bg-zinc-950 border border-zinc-800 p-2 space-y-1"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-300">{label}</span>
                  <span className="tabular-nums font-semibold text-emerald-400">
                    {normPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={rawVal}
                  onChange={(e) => handleWeightChange(key, e.target.value)}
                  className="w-full accent-emerald-500"
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
