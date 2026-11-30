import { useLocation, useNavigate } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useToastStore } from '@/stores/useToastStore';
import type { JlptLevel, LessonSummary } from '@/types/curriculum';
import { LessonCard } from './LessonCard';
import { QueryErrorPanel } from './QueryErrorPanel';
import { useLessons } from './hooks';

export function LessonsTab({ level }: { level: JlptLevel }) {
  const q = useLessons(level);
  const navigate = useNavigate();
  const { search } = useLocation();
  const toast = useToastStore((s) => s.push);

  const open = (l: LessonSummary) => {
    if (l.locked) {                      // KHÔNG gọi chi tiết bài: toast + bảng giá
      toast('Bài học này thuộc gói Pro. Nâng cấp để mở khóa.', 'info');
      navigate({ pathname: '/pricing', search });
      return;
    }
    navigate({ pathname: `/lessons/${l.id}`, search });
  };

  if (q.isPending) return <PageSkeleton label="Đang tải lộ trình bài học…" />;
  if (q.isError) return <QueryErrorPanel error={q.error} onRetry={() => void q.refetch()} retrying={q.isFetching} />;
  if (q.data.length === 0) {
    return <p className="rounded-2xl bg-white p-6 text-center text-slate-600 shadow-soft">Chưa có bài học nào được xuất bản ở cấp độ {level}.</p>;
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {q.data.map((l) => (
        <li key={l.id}><LessonCard lesson={l} onOpen={open} /></li>
      ))}
    </ul>
  );
}
