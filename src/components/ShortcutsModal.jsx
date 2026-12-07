import { X, Keyboard } from 'lucide-react';

const SHORTCUTS = [
  { keys: 'J / K', description: 'Move focus down / up across news or job cards' },
  { keys: 'Enter / O', description: 'Open the focused item in the Markdown Reader' },
  { keys: 'B', description: 'Bookmark or unbookmark the focused item' },
  { keys: 'L', description: 'Play or pause Read-Aloud audio inside the Reader' },
  { keys: 'Ctrl+K / Cmd+K', description: 'Open the Command Palette' },
  { keys: '?', description: 'Show or hide this Keyboard Shortcuts guide' },
  { keys: 'Esc', description: 'Close the active modal or reader' },
];

export default function ShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-label="Keyboard Shortcuts"
        className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5 text-xs"
            >
              <span className="text-[var(--text-secondary)]">{item.description}</span>
              <kbd className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-primary)] shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
