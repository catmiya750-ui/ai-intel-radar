import { HelpCircle } from 'lucide-react';

export default function InfoTooltip({ text, className = '' }) {
  if (!text) return null;
  return (
    <span
      className={`inline-flex items-center align-middle text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-help ${className}`}
      title={text}
      aria-label={text}
      role="img"
    >
      <HelpCircle className="h-3.5 w-3.5" />
    </span>
  );
}
