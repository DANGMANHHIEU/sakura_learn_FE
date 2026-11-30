import { useEffect } from 'react';
import { isApiError } from '@/api/errors';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { ProPaywallCard } from '@/features/curriculum/ProPaywallCard';
import { QueryErrorPanel } from '@/features/curriculum/QueryErrorPanel';
import { useLessonDetail } from '@/features/curriculum/hooks';
import type { JlptLevel, LessonSummary } from '@/types/curriculum';
import { GrammarPatternList } from './GrammarPatternList';
import { MiniQuizView } from './MiniQuizView';

interface Props {
  level: JlptLevel;
  lessons: LessonSummary[] | undefined;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

/** Tab "Ngữ pháp & Mini Quiz": dropdown chọn bài (🔒 [Pro] / 🎁 [Free]); bài khóa ⇒ ProPaywallCard, không tải chi tiết. */
export function GrammarQuizTab({ level, lessons, selectedId, onSelect }: Props) {
  const list = lessons ?? [];
  const selected = list.find((l) => l.id === selectedId) ?? list.find((l) => !l.locked) ?? list[0];

  useEffect(() => { if (selected && selected.id !== selectedId) onSelect(selected.id); }, [selected, selectedId, onSelect]);

  const detail = useLessonDetail(selected?.id, !!selected && !selected.locked);

  if (!lessons) return <PageSkeleton label="Đang tải ngữ pháp…" />;
  if (list.length === 0) {
    return <p className="rounded-2xl bg-white p-6 text-center text-slate-600 shadow-soft">Chưa có bài học nào ở cấp độ {level}.</p>;
  }

  const paywalled = selected!.locked || (isApiError(detail.error) && detail.error.code === 'LESSON_REQUIRES_PRO');
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="grammar-lesson" className="text-sm font-bold text-slate-700">Chọn bài học</label>
        <select
          id="grammar-lesson"
          value={selected!.id}
          onChange={(e) => onSelect(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {list.map((l) => (
            <option key={l.id} value={l.id}>{l.locked ? '🔒 [Pro]' : '🎁 [Free]'} {l.title}</option>
          ))}
        </select>
      </div>
      {paywalled ? (
        <ProPaywallCard title="Ngữ pháp & Mini Quiz của bài này thuộc gói Pro" />
      ) : detail.isPending ? (
        <PageSkeleton label="Đang tải bài học…" />
      ) : detail.isError ? (
        <QueryErrorPanel error={detail.error} onRetry={() => void detail.refetch()} retrying={detail.isFetching} />
      ) : (
        <>
          <GrammarPatternList grammars={detail.data.grammars} />
          <MiniQuizView quizzes={detail.data.quizzes} />
        </>
      )}
    </div>
  );
}
