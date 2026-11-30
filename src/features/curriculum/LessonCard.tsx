import { CheckCircle2, Clock, Crown, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { LessonSummary } from '@/types/curriculum';

/**
 * Thẻ bài: chip kỹ năng, badge tier, badge trạng thái, meta, CTA (FE.md §8.1).
 * Bài bị khóa KHÔNG tải chi tiết — chỉ báo cho cha (toast + /pricing).
 */
export function LessonCard({ lesson, onOpen }: { lesson: LessonSummary; onOpen: (l: LessonSummary) => void }) {
  const pro = lesson.accessTier !== 'free';
  return (
    <article
      data-locked={lesson.locked || undefined}
      className={cn('flex flex-col rounded-2xl border bg-white p-5 shadow-soft', lesson.locked ? 'border-amber-200' : 'border-slate-200')}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{lesson.skill.name}</span>
        {pro ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900"><Crown aria-hidden="true" size={12} /> Pro</span>
        ) : (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">Học thử</span>
        )}
        {lesson.locked ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-rose-800"><Lock aria-hidden="true" size={12} /> Cần gói Pro</span>
        ) : lesson.completed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800"><CheckCircle2 aria-hidden="true" size={12} /> Đã hoàn thành</span>
        ) : (
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">{pro ? 'Đã mở khóa' : 'Miễn phí'}</span>
        )}
      </div>
      <h3 className="mt-3 text-base font-extrabold text-slate-900"><span lang="ja" className="font-jp">{lesson.title}</span></h3>
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{lesson.description}</p>
      <p className="mt-3 flex items-center gap-3 text-xs font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" size={12} /> {lesson.durationMinutes} phút</span>
        <span>{lesson.grammarCount} ngữ pháp</span>
        <span>{lesson.vocabCount} từ</span>
      </p>
      <Button variant={lesson.locked ? 'secondary' : 'primary'} className="mt-4 self-start" onClick={() => onOpen(lesson)}>
        {lesson.locked ? 'Mở khóa Pro →' : 'Vào học →'}
        <span className="sr-only"> — {lesson.title}</span>
      </Button>
    </article>
  );
}
