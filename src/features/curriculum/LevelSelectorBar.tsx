import { LEVELS, FALLBACK_LEVEL_META, LEVEL_BADGE_CLASS } from '@/lib/constants';
import { handleTabKeys } from '@/lib/tabKeys';
import { cn } from '@/lib/utils';
import type { JlptLevel } from '@/types/curriculum';

/** 5 pill N5–N1; role=tablist/tab/aria-selected; cuộn ngang trên mobile (FE.md §8.1). */
export function LevelSelectorBar({ level, onChange }: { level: JlptLevel; onChange: (l: JlptLevel) => void }) {
  return (
    <div role="tablist" aria-label="Chọn cấp độ JLPT" className="flex gap-2 overflow-x-auto pb-1">
      {LEVELS.map((l) => {
        const selected = l === level;
        return (
          <button
            key={l}
            type="button"
            role="tab"
            id={`level-tab-${l}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(l)}
            onKeyDown={(e) => handleTabKeys(e, LEVELS, l, onChange, (x) => `level-tab-${x}`)}
            className={cn(
              'shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition-colors',
              selected ? 'border-slate-900 bg-slate-900 text-white shadow-soft' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            <span className={cn('mr-2 rounded px-1.5 py-0.5 text-xs', selected ? 'bg-white/20 text-white' : LEVEL_BADGE_CLASS[l])}>{l}</span>
            {FALLBACK_LEVEL_META[l].label}
          </button>
        );
      })}
    </div>
  );
}
