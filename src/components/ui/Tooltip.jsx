import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export default function Tooltip({ text, label = 'What is this?' }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={label}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer transition-colors"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[11px] font-normal leading-snug text-[var(--text)] shadow-lg pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
}
