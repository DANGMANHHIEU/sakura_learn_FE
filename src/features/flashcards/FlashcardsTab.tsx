import { useEffect } from 'react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { QueryErrorPanel } from '@/features/curriculum/QueryErrorPanel';
import { useFlashcards } from '@/features/curriculum/hooks';
import { useSetCardStatus } from '@/features/progress/hooks';
import { useUiStore } from '@/stores/useUiStore';
import type { JlptLevel } from '@/types/curriculum';
import { FlashcardDeck } from './FlashcardDeck';

export function FlashcardsTab({ level }: { level: JlptLevel }) {
  const q = useFlashcards(level);
  const setStatus = useSetCardStatus(level);
  const resetFlashcard = useUiStore((s) => s.resetFlashcard);
  useEffect(() => { resetFlashcard(); }, [level, resetFlashcard]);   // đổi level ⇒ về thẻ đầu

  if (q.isPending) return <PageSkeleton label="Đang tải flashcard…" />;
  if (q.isError) return <QueryErrorPanel error={q.error} onRetry={() => void q.refetch()} retrying={q.isFetching} />;
  return <FlashcardDeck cards={q.data} onStatus={(c, status) => setStatus.mutate({ vocabId: c.id, status })} />;
}
