import { Volume2 } from 'lucide-react';
import { Jp } from '@/components/shared/Jp';
import { useJapaneseSpeech } from '@/hooks/useJapaneseSpeech';
import { useToastStore } from '@/stores/useToastStore';
import type { JlptLevelMeta } from '@/types/curriculum';

interface Props {
  meta: JlptLevelMeta;
  /** số bài đã hoàn thành / tổng số bài đã xuất bản của cấp; undefined khi chưa tải */
  progress?: { done: number; total: number };
}

export function LevelOverviewCard({ meta, progress }: Props) {
  const { speak } = useJapaneseSpeech();
  const toast = useToastStore((s) => s.push);
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <section aria-labelledby="level-title" className="rounded-2xl bg-white p-5 shadow-card">
      <h2 id="level-title" className="text-xl font-extrabold text-slate-900">{meta.title}</h2>
      <dl className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
        <div><dt className="font-bold text-slate-500">Mục tiêu từ vựng</dt><dd>{meta.vocabGoal}</dd></div>
        <div><dt className="font-bold text-slate-500">Mục tiêu ngữ pháp</dt><dd>{meta.grammarGoal}</dd></div>
      </dl>
      <div className="mt-4">
        <div className="flex justify-between text-xs font-bold text-slate-500">
          <span>Tiến độ cấp độ</span>
          <span>{progress ? `${progress.done}/${progress.total} bài • ${pct}%` : '—'}</span>
        </div>
        <div role="progressbar" aria-label="Tiến độ cấp độ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => { if (!speak(meta.sampleSentenceJp)) toast('Trình duyệt chưa hỗ trợ phát âm tiếng Nhật.', 'error'); }}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigoJp px-4 py-2 text-sm font-bold text-white hover:bg-blue-950"
      >
        <Volume2 aria-hidden="true" size={16} /> Nghe câu khẩu hiệu cấp độ
      </button>
      <p className="mt-2 text-sm text-slate-500"><Jp>{meta.sampleSentenceJp}</Jp></p>
    </section>
  );
}
