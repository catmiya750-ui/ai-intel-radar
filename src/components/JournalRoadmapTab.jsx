import { useMemo, useState } from 'react';
import {
  BookOpen,
  Flame,
  Clock,
  Layers,
  Plus,
  Trash2,
  ExternalLink,
  CheckSquare,
  Square,
  Compass,
  Sparkles,
  Loader2,
  TrendingUp,
  BarChart3,
  Award,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';

const SOURCE_TYPES = [
  { id: 'article', label: 'Article' },
  { id: 'paper', label: 'Paper' },
  { id: 'course', label: 'Course' },
  { id: 'project', label: 'Project' },
  { id: 'job', label: 'Job Prep' },
];

export function computeLearningStreakDays(logs = []) {
  const days = new Set(
    logs
      .map((l) => (l.date || '').slice(0, 10))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  if (days.size === 0) return 0;

  const today = new Date();
  let cursor = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );
  const todayStr = cursor.toISOString().slice(0, 10);
  if (!days.has(todayStr)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!days.has(cursor.toISOString().slice(0, 10))) return 0;
  }

  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export default function JournalRoadmapTab({
  skills = [],
  learningLogs = [],
  goals = [],
  onAddLearningLog,
  onDeleteLearningLog,
  onSaveGoal,
  onDeleteGoal,
  onAutoBuildRoadmap,
  isBuildingRoadmap = false,
  onBumpSkillLevel,
}) {
  const [bumpPromptGoal, setBumpPromptGoal] = useState(null);
  const [bumpEvidenceUrl, setBumpEvidenceUrl] = useState('');
  const [topic, setTopic] = useState('');
  const [sourceType, setSourceType] = useState('article');
  const [sourceUrl, setSourceUrl] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState([]);
  const [minutesSpent, setMinutesSpent] = useState(30);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');

  // Roadmap goal form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalPhase, setGoalPhase] = useState('30d');
  const [goalSkillId, setGoalSkillId] = useState('');

  const skillsMap = useMemo(
    () => new Map(skills.map((s) => [s.id, s])),
    [skills]
  );

  const stats = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 3600 * 1000;
    const monthAgo = now - 30 * 24 * 3600 * 1000;

    let weekMinutes = 0;
    const monthSkills = new Set();

    for (const log of learningLogs) {
      const ms = Date.parse(log.date || '');
      if (!Number.isNaN(ms) && ms >= weekAgo) {
        weekMinutes += Number(log.minutesSpent) || 0;
      }
      if (!Number.isNaN(ms) && ms >= monthAgo) {
        for (const sid of log.skillIds || []) monthSkills.add(sid);
      }
    }

    return {
      hoursThisWeek: (weekMinutes / 60).toFixed(1),
      streakDays: computeLearningStreakDays(learningLogs),
      skillsPracticedMonth: monthSkills.size,
    };
  }, [learningLogs]);

  const weeklyReview = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 3600 * 1000;
    const twoWeeksAgo = now - 14 * 24 * 3600 * 1000;

    let thisMins = 0;
    let prevMins = 0;
    const thisSkills = new Set();
    let articlesLearned = 0;

    for (const log of learningLogs) {
      const ms = Date.parse(log.date || '');
      if (Number.isNaN(ms)) continue;
      if (ms >= weekAgo) {
        thisMins += Number(log.minutesSpent) || 0;
        for (const sid of log.skillIds || []) thisSkills.add(sid);
        if (log.sourceType === 'article' || log.sourceType === 'paper') {
          articlesLearned += 1;
        }
      } else if (ms >= twoWeeksAgo) {
        prevMins += Number(log.minutesSpent) || 0;
      }
    }

    const thisHours = Number((thisMins / 60).toFixed(1));
    const prevHours = Number((prevMins / 60).toFixed(1));
    const diff = Number((thisHours - prevHours).toFixed(1));
    const completedGoals = goals.filter((g) => g.completed).length;

    let summaryText = '';
    if (thisHours === 0 && articlesLearned === 0 && completedGoals === 0) {
      summaryText =
        'Fresh week ahead — log even 15 minutes of practice or mark an article as learned to build momentum.';
    } else {
      const comparison =
        diff > 0
          ? `up ${diff}h from last week`
          : diff < 0
          ? `${Math.abs(diff)}h less than last week`
          : 'matching last week';
      summaryText = `You logged ${thisHours}h across ${thisSkills.size} ${
        thisSkills.size === 1 ? 'skill' : 'skills'
      } (${comparison}), marked ${articlesLearned} ${
        articlesLearned === 1 ? 'article/paper' : 'articles/papers'
      } as learned, and completed ${completedGoals} roadmap ${
        completedGoals === 1 ? 'milestone' : 'milestones'
      }.`;
    }

    return {
      thisHours,
      prevHours,
      skillsCount: thisSkills.size,
      articlesLearned,
      completedGoals,
      summaryText,
    };
  }, [learningLogs, goals]);

  const eightWeekTrend = useMemo(() => {
    const now = Date.now();
    const weekMs = 7 * 24 * 3600 * 1000;
    const buckets = Array.from({ length: 8 }, (_, idx) => {
      const offsetFromCurrent = 7 - idx;
      return {
        label: offsetFromCurrent === 0 ? 'This wk' : `${offsetFromCurrent}w ago`,
        minutes: 0,
      };
    });

    for (const log of learningLogs) {
      const ms = Date.parse(log.date || '');
      if (Number.isNaN(ms)) continue;
      const age = now - ms;
      if (age < 0 || age >= 8 * weekMs) continue;
      const weeksAgo = Math.floor(age / weekMs);
      const bucketIdx = 7 - weeksAgo;
      if (buckets[bucketIdx]) {
        buckets[bucketIdx].minutes += Number(log.minutesSpent) || 0;
      }
    }

    return buckets.map((b) => ({
      week: b.label,
      hours: Number((b.minutes / 60).toFixed(1)),
    }));
  }, [learningLogs]);

  const trendTakeaway = useMemo(() => {
    const peak = eightWeekTrend.reduce(
      (best, cur) => (cur.hours > best.hours ? cur : best),
      { week: '', hours: 0 }
    );
    if (peak.hours === 0) {
      return 'Log your first session below to start tracking your 8-week learning trend.';
    }
    return `Peak week: ${peak.hours}h (${peak.week}). Consistency beats cramming.`;
  }, [eightWeekTrend]);

  const sortedLogs = useMemo(
    () =>
      [...learningLogs].sort(
        (a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0)
      ),
    [learningLogs]
  );

  const handleToggleSkill = (id) => {
    setSelectedSkillIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmitLog = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    await onAddLearningLog?.({
      id: `log-${Date.now()}`,
      topic: topic.trim(),
      sourceType,
      sourceUrl: sourceUrl.trim() || null,
      skillIds: selectedSkillIds,
      minutesSpent: Math.max(1, Number(minutesSpent) || 15),
      note: note.trim(),
      date: date || new Date().toISOString().slice(0, 10),
    });
    setTopic('');
    setSourceUrl('');
    setSelectedSkillIds([]);
    setNote('');
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const daysOffset = goalPhase === '30d' ? 30 : goalPhase === '60d' ? 60 : 90;
    const targetDate = new Date(Date.now() + daysOffset * 24 * 3600 * 1000)
      .toISOString()
      .slice(0, 10);

    await onSaveGoal?.({
      id: `goal-${Date.now()}`,
      skillId: goalSkillId || null,
      title: goalTitle.trim(),
      phase: goalPhase,
      completed: false,
      targetDate,
    });
    setGoalTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              Total Hours This Week
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
              {stats.hoursThisWeek}h
            </div>
          </div>
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center border border-[var(--border-subtle)]"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              Current Learning Streak
              <InfoTooltip text={TOOLTIPS.learningStreak} />
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
              {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}
            </div>
          </div>
          <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-amber-500/10 border border-amber-500/25 text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              Skills Practiced This Month
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
              {stats.skillsPracticedMonth}
            </div>
          </div>
          <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
            <Layers className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* This Week's Review + 8-Week Learning Hours Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                This Week&apos;s Review
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {weeklyReview.summaryText}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)] text-xs">
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[11px] text-[var(--text-muted)]">This vs. Last Week</div>
              <div className="font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                {weeklyReview.thisHours}h / {weeklyReview.prevHours}h
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[11px] text-[var(--text-muted)]">Articles &amp; Goals</div>
              <div className="font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                {weeklyReview.articlesLearned} read &middot; {weeklyReview.completedGoals} done
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Weekly Learning Hours (Last 8 Weeks)
              </h2>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {trendTakeaway}
            </span>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={eightWeekTrend}
                margin={{ top: 6, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border-subtle)"
                  vertical={false}
                />
                <XAxis
                  dataKey="week"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip
                  formatter={(value) => [`${value}h`, 'Logged']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 12,
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
                <Bar
                  dataKey="hours"
                  fill="var(--accent-primary)"
                  radius={[6, 6, 0, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Quick Log Form */}
      <form
        onSubmit={handleSubmitLog}
        className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Log What You Learned
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g., Built RAG eval pipeline)"
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />

          <select
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {SOURCE_TYPES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={minutesSpent}
              onChange={(e) => setMinutesSpent(e.target.value)}
              placeholder="Mins"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs tabular-nums text-[var(--text-primary)]"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>

        {skills.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Link Skills (automatically updates Last Practiced):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((sk) => {
                const active = selectedSkillIds.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => handleToggleSkill(sk.id)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent-primary)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    {sk.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="1–2 line takeaway note..."
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <div className="flex gap-2">
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Optional URL"
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Log
            </button>
          </div>
        </div>
      </form>

      {/* Chronological Timeline */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Learning Timeline ({sortedLogs.length})
        </h2>

        {sortedLogs.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
            No learning sessions logged yet. Log a topic above or click &ldquo;Mark as Learned&rdquo; while reading an article.
          </p>
        ) : (
          <div className="space-y-2.5">
            {sortedLogs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] capitalize">
                      {entry.sourceType}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {entry.topic}
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                      &middot; {entry.minutesSpent}m &middot; {entry.date}
                    </span>
                  </div>

                  {entry.note && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {entry.note}
                    </p>
                  )}

                  {(entry.skillIds || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {entry.skillIds.map((sid) => (
                        <span
                          key={sid}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          {skillsMap.get(sid)?.name || sid}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {entry.sourceUrl && (
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteLearningLog?.(entry.id)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                    aria-label="Delete log entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 30 / 60 / 90-Day Roadmap Section */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                30 / 60 / 90-Day Roadmap
              </h2>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              Generated from your Top 5 skill gaps (Days 1–30 Core, Days 31–60 Applied Build, Days 61–90 Production).
            </p>
          </div>
          {onAutoBuildRoadmap && (
            <button
              type="button"
              disabled={isBuildingRoadmap}
              onClick={onAutoBuildRoadmap}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              {isBuildingRoadmap ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {isBuildingRoadmap ? 'Building Plan...' : 'Auto-build 30/60/90-day plan'}
            </button>
          )}
        </div>

        {bumpPromptGoal && bumpPromptGoal.skillId && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-300">
              <TrendingUp className="h-4 w-4 shrink-0" />
              <span>
                Nice work completing <strong>{bumpPromptGoal.title}</strong>! Bump{' '}
                <strong>{skillsMap.get(bumpPromptGoal.skillId)?.name || bumpPromptGoal.skillId}</strong>{' '}
                level +1 &amp; attach proof?
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={bumpEvidenceUrl}
                onChange={(e) => setBumpEvidenceUrl(e.target.value)}
                placeholder="Optional GitHub URL..."
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={async () => {
                  await onBumpSkillLevel?.(
                    bumpPromptGoal.skillId,
                    bumpPromptGoal.title,
                    bumpEvidenceUrl.trim() || null
                  );
                  setBumpPromptGoal(null);
                  setBumpEvidenceUrl('');
                }}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                Bump Level +1
              </button>
              <button
                type="button"
                onClick={() => setBumpPromptGoal(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] px-1.5 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleAddGoal} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Add a manual roadmap goal..."
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <select
            value={goalPhase}
            onChange={(e) => setGoalPhase(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="30d">First 30 Days</option>
            <option value="60d">60 Days</option>
            <option value="90d">90 Days</option>
          </select>
          <div className="flex gap-2">
            <select
              value={goalSkillId}
              onChange={(e) => setGoalSkillId(e.target.value)}
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">Any Skill</option>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              Add
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            { id: '30d', label: '30 Days' },
            { id: '60d', label: '60 Days' },
            { id: '90d', label: '90 Days' },
          ].map((phase) => {
            const phaseGoals = goals.filter((g) => g.phase === phase.id);
            return (
              <div
                key={phase.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 space-y-2.5"
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {phase.label} ({phaseGoals.length})
                </div>
                {phaseGoals.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    No goals in this phase yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {phaseGoals.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={async () => {
                            const nextCompleted = !g.completed;
                            await onSaveGoal?.({ ...g, completed: nextCompleted });
                            if (nextCompleted && g.skillId && onBumpSkillLevel) {
                              setBumpPromptGoal(g);
                            }
                          }}
                          className="flex items-start gap-2 text-left cursor-pointer"
                        >
                          {g.completed ? (
                            <CheckSquare
                              className="h-4 w-4 shrink-0 mt-0.5"
                              style={{ color: 'var(--accent-primary)' }}
                            />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 mt-0.5 text-[var(--text-muted)]" />
                          )}
                          <span
                            className={
                              g.completed
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }
                          >
                            {g.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal?.(g.id)}
                          className="text-[var(--text-muted)] hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
