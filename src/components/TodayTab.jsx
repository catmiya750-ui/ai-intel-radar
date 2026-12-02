import { useMemo } from 'react';
import {
  Sun,
  Flame,
  Clock,
  BookOpenText,
  ArrowRight,
  Compass,
  Target,
  Sparkles,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { computeLearningStreakDays } from './JournalRoadmapTab';
import { formatPublishedDate } from '../utils/dataFetcher';
import { TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayTab({
  targetProfile,
  skills = [],
  learningLogs = [],
  discoveryArticles = [],
  intelData = {},
  roleReadiness = 0,
  topGapSkills = [],
  isLoadingInitial = false,
  onSelectTab,
  onOpenArticle,
  onOpenExplore,
  onQuickLogSkill,
  onStartWeeklyGoal,
}) {
  const weekStats = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 3600 * 1000;
    const twoWeeksAgo = now - 14 * 24 * 3600 * 1000;
    let thisWeekMins = 0;
    let lastWeekMins = 0;

    for (const l of learningLogs) {
      const ms = Date.parse(l.date || '');
      if (Number.isNaN(ms)) continue;
      const mins = Number(l.minutesSpent) || 0;
      if (ms >= weekAgo) thisWeekMins += mins;
      else if (ms >= twoWeeksAgo) lastWeekMins += mins;
    }

    const thisHours = Number((thisWeekMins / 60).toFixed(1));
    const lastHours = Number((lastWeekMins / 60).toFixed(1));
    const diff = Number((thisHours - lastHours).toFixed(1));

    return {
      hours: thisHours.toFixed(1),
      lastHours: lastHours.toFixed(1),
      diffLabel:
        diff > 0
          ? `+${diff}h vs last week`
          : diff < 0
          ? `${diff}h vs last week`
          : 'Same as last week',
      streak: computeLearningStreakDays(learningLogs),
    };
  }, [learningLogs]);

  const topGap = topGapSkills[0] || null;

  const recommendedArticle = useMemo(() => {
    const pool =
      discoveryArticles.length > 0
        ? [...discoveryArticles].sort((a, b) => {
            const fitDiff = (b.scores?.personalFit || 0) - (a.scores?.personalFit || 0);
            if (fitDiff !== 0) return fitDiff;
            return (b.scores?.trending || 0) - (a.scores?.trending || 0);
          })
        : [...(intelData.aiLabs || []), ...(intelData.researchPapers || [])];

    const learnedUrls = new Set(learningLogs.map((l) => l.sourceUrl).filter(Boolean));
    return pool.find((a) => !learnedUrls.has(a.url)) || pool[0] || null;
  }, [discoveryArticles, intelData, learningLogs]);

  if (isLoadingInitial) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-40 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="h-40 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="h-40 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Readiness Header */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center border border-[var(--border-subtle)] shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Sun className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              {getGreeting()} &mdash; You are{' '}
              <span className="tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                {roleReadiness}%
              </span>{' '}
              ready for {targetProfile?.targetRole || 'AI / ML Engineer'} roles in{' '}
              {targetProfile?.targetCity || 'Bengaluru'}
              <InfoTooltip
                className="ml-1.5"
                text="Weighted across the top 12 in-demand skills for your target role based on your current 0–4 skill levels."
              />
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Experience: {targetProfile?.experienceLevel || '2–5 yrs'} &middot;{' '}
              <span className="tabular-nums">{skills.length}</span> skills tracked &middot;{' '}
              <span className="tabular-nums">{topGapSkills.length}</span> priority gaps identified
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenExplore}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <Compass className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
          Explore News &amp; Papers
        </button>
      </section>

      {/* 3-Card Weekly Focus Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Top Skill Gap */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Target className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                Top Skill Gap
              </span>
              {topGap && (
                <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  Priority {topGap.priorityScore}
                </span>
              )}
            </div>

            {topGap ? (
              <>
                <div className="text-base font-semibold text-[var(--text-primary)]">
                  {topGap.name}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {topGap.reason}
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Add skills in My Skills or sync Company Job Boards in Market to pinpoint your #1 skill gap.
              </p>
            )}
          </div>

          {topGap ? (
            <button
              type="button"
              onClick={() => onQuickLogSkill?.(topGap)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Log practice
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab?.('my-skills')}
              className="inline-flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              Go to My Skills <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>

        {/* Card 2: This Week's Hours & Streak */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <Clock className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              This Week&apos;s Hours &amp; Streak
            </span>
            <InfoTooltip text={TOOLTIPS.learningStreak} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3">
              <div className="text-[11px] text-[var(--text-secondary)]">Hours</div>
              <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                {weekStats.hours}h
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                {weekStats.diffLabel}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3">
              <div className="text-[11px] text-[var(--text-secondary)]">Streak</div>
              <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5 inline-flex items-center gap-1">
                <Flame className="h-4 w-4 text-amber-400" />
                {weekStats.streak}d
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                Active days
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab?.('journal-roadmap')}
            className="inline-flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--accent-primary)' }}
          >
            Open Journal &amp; Roadmap <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>

        {/* Card 3: Recommended Article to Read */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <BookOpenText className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              Recommended Article to Read
            </span>
            {recommendedArticle?.scores?.personalFit > 0 && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                Matches your gaps
              </span>
            )}
          </div>

          {recommendedArticle ? (
            <>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
                  {recommendedArticle.title}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {recommendedArticle.publisher || recommendedArticle.source || 'Source'} &middot;{' '}
                  {formatPublishedDate(
                    recommendedArticle.publishedAt,
                    recommendedArticle.timestamp
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenArticle?.(recommendedArticle)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Read &amp; Mark as Learned
              </button>
            </>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Syncing fresh articles in the background&hellip;
            </p>
          )}
        </section>
      </div>

      {/* Top 5 Skills to Learn Next + Primary CTA */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Top 5 Skills to Learn Next
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Ranked by live job demand, momentum, and your current skill gap.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStartWeeklyGoal?.(topGap)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-fg)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Start this week&apos;s goal
          </button>
        </div>

        {topGapSkills.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-6 text-center text-xs text-[var(--text-secondary)]">
            No skill gaps detected yet. Add skills in <strong>My Skills</strong> or sync jobs in <strong>Market</strong> to generate your Top 5 priorities.
          </div>
        ) : (
          <div className="space-y-2.5">
            {topGapSkills.map((gap, idx) => (
              <div
                key={gap.skillId}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold tabular-nums text-[var(--text-muted)]">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {gap.name}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                      {gap.category}
                    </span>
                    {gap.risingUnlogged && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        <Sparkles className="h-2.5 w-2.5" />
                        Rising topic &mdash; you have 0 notes
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{gap.reason}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-28 space-y-1">
                    <div className="flex justify-between text-[10px] tabular-nums text-[var(--text-muted)]">
                      <span>Priority</span>
                      <span>{gap.priorityScore}/100</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, gap.priorityScore)}%`,
                          backgroundColor: 'var(--accent-primary)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
