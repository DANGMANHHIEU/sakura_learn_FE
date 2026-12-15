import { Pause, Play, RotateCcw } from 'lucide-react';
import { AUTO_PLAY_SPEEDS, type useVocabAutoPlay } from './useVocabAutoPlay';

type Player = ReturnType<typeof useVocabAutoPlay>;

/** Thanh điều khiển "Nghe tự động" cho danh sách từ vựng. */
export function VocabAutoPlayBar({ player, total, onUnsupported }: { player: Player; total: number; onUnsupported: () => void }) {
  const { status, index, speed, setSpeed, withExample, setWithExample, toggle, restart } = player;
  const playing = status === 'playing';

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3">
      <button
        type="button"
        disabled={total === 0}
        aria-pressed={playing}
        onClick={() => { if (!toggle()) onUnsupported(); }}
        className="inline-flex min-w-[9.5rem] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-soft transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {playing ? <Pause aria-hidden="true" size={16} fill="currentColor" /> : <Play aria-hidden="true" size={16} fill="currentColor" />}
        {playing ? 'Tạm dừng' : status === 'paused' ? 'Tiếp tục' : 'Nghe tự động'}
      </button>
      <button
        type="button"
        disabled={status === 'idle'}
        onClick={() => { if (!restart()) onUnsupported(); }}
        aria-label="Phát lại từ đầu"
        title="Phát lại từ đầu"
        className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw aria-hidden="true" size={18} />
      </button>

      <span aria-hidden="true" className="hidden h-6 w-px bg-slate-300 sm:block" />

      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        Tốc độ:
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold"
        >
          {AUTO_PLAY_SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
      </label>

      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={withExample}
          onChange={(e) => setWithExample(e.target.checked)}
          className="h-4 w-4 cursor-pointer accent-blue-600"
        />
        Đọc cả ví dụ
      </label>

      <p role="status" aria-live="polite" className="ml-auto text-xs font-semibold text-slate-500">
        {status !== 'idle' && index >= 0
          ? `${playing ? 'Đang đọc' : 'Dừng ở'} từ ${index + 1}/${total}`
          : 'Mẹo: bấm vào một từ để nghe từ đó trở đi'}
      </p>
    </div>
  );
}
