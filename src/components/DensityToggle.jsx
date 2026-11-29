import { LayoutGrid, List } from 'lucide-react';

export default function DensityToggle({ density, onChange }) {
  return (
    <div
      className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 shrink-0"
      role="group"
      aria-label="View density"
    >
      <button
        type="button"
        onClick={() => onChange('compact')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          density === 'compact'
            ? 'bg-zinc-800 text-zinc-100'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <List className="h-3.5 w-3.5" />
        Compact
      </button>
      <button
        type="button"
        onClick={() => onChange('cards')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          density === 'cards'
            ? 'bg-zinc-800 text-zinc-100'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Cards
      </button>
    </div>
  );
}
