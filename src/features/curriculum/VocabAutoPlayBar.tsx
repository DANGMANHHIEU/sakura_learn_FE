import { Pause, Play, Square } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AUTO_PLAY_SPEEDS, type useVocabAutoPlay } from './useVocabAutoPlay';

type Player = ReturnType<typeof useVocabAutoPlay>;

/** Thanh điều khiển "Nghe tự động" cho danh sách từ vựng. */
export function VocabAutoPlayBar({ player, total, onUnsupported }: { player: Player; total: number; onUnsupported: () => void }) {
  const { status, index, speed, setSpeed, autoNext, setAutoNext, play, pause, stop } = player;
  const playing = status === 'playing';
  const btn = 'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3">
      <button
        type="button"
        disabled={total === 0}
        aria-pressed={playing}
        onClick={() => { if (!play()) onUnsupported(); }}
        className={cn(btn, 'bg-blue-600 text-white shadow-soft hover:bg-blue-700', playing && 'ring-2 ring-blue-300')}
      >
        <Play aria-hidden="true" size={16} fill="currentColor" />
        {status === 'paused' ? 'Tiếp tục' : 'Nghe tự động'}
      </button>
      <button type="button" disabled={!playing} onClick={pause} className={cn(btn, 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50')}>
        <Pause aria-hidden="true" size={16} fill="currentColor" /> Tạm dừng
      </button>
      <button type="button" disabled={status === 'idle'} onClick={stop} className={cn(btn, 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50')}>
        <Square aria-hidden="true" size={14} fill="currentColor" /> Dừng
      </button>

      <span aria-hidden="true" className="hidden h-6 w-px bg-slate-300 sm:block" />

      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        Tốc độ phát:
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold"
        >
          {AUTO_PLAY_SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
      </label>

      <span aria-hidden="true" className="hidden h-6 w-px bg-slate-300 sm:block" />

      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
        <button
          type="button"
          role="switch"
          aria-checked={autoNext}
          onClick={() => setAutoNext(!autoNext)}
          className={cn('relative h-6 w-11 rounded-full transition-colors', autoNext ? 'bg-blue-600' : 'bg-slate-300')}
        >
          <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', autoNext ? 'left-[22px]' : 'left-0.5')} />
        </button>
        Tự chuyển từ tiếp theo
      </label>

      <p role="status" aria-live="polite" className="ml-auto text-xs font-semibold text-slate-500">
        {status !== 'idle' && index >= 0 ? `${playing ? 'Đang đọc' : 'Dừng ở'} từ ${index + 1}/${total}` : ''}
      </p>
    </div>
  );
}
