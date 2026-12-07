import { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';

export const TRACK_A_TOUR_STORAGE_KEY = 'nous_track_a_tour_v1';

export const TRACK_A_TOUR_STEPS = [
  {
    id: 'today',
    title: 'Today',
    description:
      'Your daily AI & tech radar—spot real shifts, watchlist hits, and generate a 1-click morning brief.',
    icon: Sparkles,
  },
  {
    id: 'explore',
    title: 'Explore News',
    description:
      'Seven free sources merged into deduplicated story clusters, with Fact-checked summaries.',
    icon: Compass,
  },
  {
    id: 'research',
    title: 'Research Library',
    description:
      'Search OpenAlex, arXiv, Semantic Scholar, DOAJ & more, read open-access papers, and export highlights.',
    icon: BookOpen,
  },
  {
    id: 'jobs-saved',
    title: 'Live Jobs & Saved',
    description:
      'Track openings across 35+ company job boards, read full JDs in-app, and save items offline.',
    icon: Briefcase,
  },
];

export function hasCompletedTrackATour() {
  try {
    return localStorage.getItem(TRACK_A_TOUR_STORAGE_KEY) === 'done';
  } catch {
    return false;
  }
}

export function markTrackATourDone() {
  try {
    localStorage.setItem(TRACK_A_TOUR_STORAGE_KEY, 'done');
  } catch {
    // Ignore storage errors
  }
}

export default function OnboardingTour({ isOpen, onClose }) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!isOpen) return null;

  const current = TRACK_A_TOUR_STEPS[stepIndex] || TRACK_A_TOUR_STEPS[0];
  const Icon = current.icon;
  const isLast = stepIndex === TRACK_A_TOUR_STEPS.length - 1;

  const handleFinish = () => {
    markTrackATourDone();
    setStepIndex(0);
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Nous Tour"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={handleFinish}
      />
      <div className="relative z-10 w-full max-w-md rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-[10px]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Icon className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
                Step {stepIndex + 1} of {TRACK_A_TOUR_STEPS.length}
              </span>
              <h2 className="text-base font-semibold text-[var(--text)]">
                {current.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            aria-label="Dismiss tour"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[10px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          {current.description}
        </p>

        {/* Progress dots */}
        <div className="mt-5 flex items-center gap-1.5">
          {TRACK_A_TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to step ${idx + 1}: ${s.title}`}
              className="h-1.5 rounded-full transition-all cursor-pointer"
              style={{
                width: idx === stepIndex ? '24px' : '8px',
                backgroundColor:
                  idx === stepIndex ? 'var(--accent)' : 'var(--line)',
              }}
            />
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleFinish}
            className="text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) handleFinish();
                else setStepIndex((i) => i + 1);
              }}
              className="min-h-[38px] inline-flex items-center gap-1 rounded-[10px] px-4 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              {isLast ? 'Get Started' : 'Next'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
