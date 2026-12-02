import { useState } from 'react';
import { X, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';

export const TOUR_COMPLETED_KEY = 'nous_v2_tour_completed';

const TOUR_STEPS = [
  {
    tab: 'today',
    title: '1. Today — Your Weekly Focus',
    description:
      'See your overall role readiness %, your #1 skill gap, weekly learning hours, and recommended reading in one calm view.',
  },
  {
    tab: 'my-skills',
    title: '2. My Skills — Where You Stand',
    description:
      'Track your 0–4 skill levels, attach GitHub or project proof, and import skills directly from your resume in seconds.',
  },
  {
    tab: 'market',
    title: '3. Market — Live Job Demand',
    description:
      'Scan real company job boards, see rising skills, and check your exact % match and missing skills for every role.',
  },
  {
    tab: 'journal-roadmap',
    title: '4. Journal & Roadmap — Build Momentum',
    description:
      'Log what you learn (or click "Mark as Learned" while reading) and auto-build a 30/60/90-day plan from your skill gaps.',
  },
];

export default function OnboardingTour({ isOpen, onClose, onSelectTab }) {
  const [stepIdx, setStepIdx] = useState(0);

  if (!isOpen) return null;

  const current = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const handleFinish = () => {
    try {
      localStorage.setItem(TOUR_COMPLETED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    onClose?.();
  };

  const handleNext = () => {
    if (isLast) {
      handleFinish();
      return;
    }
    const nextIdx = stepIdx + 1;
    setStepIdx(nextIdx);
    onSelectTab?.(TOUR_STEPS[nextIdx].tab);
  };

  return (
    <div className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-4 space-y-3 animate-palette-in">
      <div className="flex items-start justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
          <Sparkles className="h-3.5 w-3.5" />
          Quick Tour ({stepIdx + 1}/{TOUR_STEPS.length})
        </div>
        <button
          type="button"
          onClick={handleFinish}
          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Skip tour"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {current.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {current.description}
        </p>
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={handleFinish}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          Skip tour
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-fg)',
          }}
        >
          {isLast ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Done
            </>
          ) : (
            <>
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
