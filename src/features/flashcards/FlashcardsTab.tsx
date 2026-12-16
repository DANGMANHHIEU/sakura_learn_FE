import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { queryKeys } from '@/api/queryKeys';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useIsGuest } from '@/features/auth/useAuth';
import { QueryErrorPanel } from '@/features/curriculum/QueryErrorPanel';
import { useFlashcards } from '@/features/curriculum/hooks';
import { useSetCardStatus } from '@/features/progress/hooks';
import { useToastStore } from '@/stores/useToastStore';
import { useUiStore } from '@/stores/useUiStore';
import type { Flashcard, JlptLevel } from '@/types/curriculum';
import { FlashcardDeck } from './FlashcardDeck';

export function FlashcardsTab({ level }: { level: JlptLevel }) {
  const q = useFlashcards(level);
  const setStatus = useSetCardStatus(level);
  const guest = useIsGuest();
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const warned = useRef(false);
  const resetFlashcard = useUiStore((s) => s.resetFlashcard);
  useEffect(() => { resetFlashcard(); }, [level, resetFlashcard]);   // đổi level ⇒ về thẻ đầu

  const onStatus = (c: Flashcard, status: 'mastered' | 'review') => {
    if (!guest) return setStatus.mutate({ vocabId: c.id, status });
    // Khách: chỉ đánh dấu tạm trên màn hình (mất khi tải lại trang), KHÔNG gọi API lưu.
    qc.setQueryData<Flashcard[]>(queryKeys.flashcards(level), (cards) => cards?.map((x) => (x.id === c.id ? { ...x, status } : x)));
    if (!warned.current) {
      warned.current = true;
      toast('Bạn đang học thử: đánh dấu thẻ chỉ giữ tạm, không được lưu. Đăng nhập để lưu tiến độ và nhận XP.', 'info');
    }
  };

  if (q.isPending) return <PageSkeleton label="Đang tải flashcard…" />;
  if (q.isError) return <QueryErrorPanel error={q.error} onRetry={() => void q.refetch()} retrying={q.isFetching} />;
  return <FlashcardDeck cards={q.data} onStatus={onStatus} showXp={!guest} />;
}
