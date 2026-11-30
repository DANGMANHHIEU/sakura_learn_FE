import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { learningApi } from '@/api/learning';
import { queryKeys } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/useAuthStore';
import type { Flashcard, JlptLevel, LessonDetail, LessonSummary, MeSettings, MeStats } from '@/types/curriculum';
import { notifyWriteError, notifyXp } from './writeErrors';

export function useMeStats() {
  const authed = useAuthStore((s) => s.status === 'authenticated');
  return useQuery<MeStats>({ queryKey: queryKeys.meStats, queryFn: learningApi.stats, enabled: authed, staleTime: 15_000 });
}

/** Đã thuộc / Cần ôn lại: optimistic update trạng thái thẻ; lỗi ⇒ hoàn tác + thông báo; xpAwarded > 0 ⇒ toast. */
export function useSetCardStatus(level: JlptLevel) {
  const qc = useQueryClient();
  const key = queryKeys.flashcards(level);
  return useMutation({
    mutationFn: ({ vocabId, status }: { vocabId: string; status: 'mastered' | 'review' }) => learningApi.setCardStatus(vocabId, status),
    onMutate: async ({ vocabId, status }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Flashcard[]>(key);
      qc.setQueryData<Flashcard[]>(key, (cards) => cards?.map((c) => (c.id === vocabId ? { ...c, status } : c)));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      notifyWriteError(e);
    },
    onSuccess: (r, v) => notifyXp(r.xpAwarded, v.status === 'mastered' ? 'đã thuộc thẻ' : undefined),
    onSettled: () => { void qc.invalidateQueries({ queryKey: queryKeys.meStats }); },
  });
}

/** Hoàn thành / bỏ hoàn thành bài: optimistic trên chi tiết bài, thẻ bài ở danh sách và /me/stats. */
export function useSetLessonCompleted() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, completed }: { lessonId: string; level: JlptLevel; completed: boolean }) => learningApi.setLessonCompleted(lessonId, completed),
    onMutate: async ({ lessonId, level, completed }) => {
      const keys = [queryKeys.lesson(lessonId), queryKeys.lessons(level), queryKeys.meStats];
      await Promise.all(keys.map((k) => qc.cancelQueries({ queryKey: k })));
      const prev = { detail: qc.getQueryData<LessonDetail>(keys[0]!), list: qc.getQueryData<LessonSummary[]>(keys[1]!), stats: qc.getQueryData<MeStats>(keys[2]!) };
      qc.setQueryData<LessonDetail>(keys[0]!, (d) => d && { ...d, completed });
      qc.setQueryData<LessonSummary[]>(keys[1]!, (l) => l?.map((x) => (x.id === lessonId ? { ...x, completed } : x)));
      qc.setQueryData<MeStats>(keys[2]!, (s) => s && {
        ...s,
        completedLessonIds: completed ? [...new Set([...s.completedLessonIds, lessonId])] : s.completedLessonIds.filter((i) => i !== lessonId),
      });
      return { prev, keys };
    },
    onError: (e, v, ctx) => {
      if (ctx) {
        qc.setQueryData(ctx.keys[0]!, ctx.prev.detail);
        qc.setQueryData(ctx.keys[1]!, ctx.prev.list);
        qc.setQueryData(ctx.keys[2]!, ctx.prev.stats);
      }
      notifyWriteError(e);
      void v;
    },
    onSuccess: (r, v) => notifyXp(r.xpAwarded, v.completed ? 'hoàn thành bài học' : undefined),
    onSettled: (_r, _e, v) => {
      void qc.invalidateQueries({ queryKey: queryKeys.meStats });
      void qc.invalidateQueries({ queryKey: queryKeys.lessons(v.level) });
    },
  });
}

export function useAnswerQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, selectedIndex }: { questionId: string; selectedIndex: number }) => learningApi.answerQuiz(questionId, selectedIndex),
    onSuccess: (r) => notifyXp(r.xpAwarded, 'trả lời đúng'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: queryKeys.meStats }); },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: Partial<MeSettings>) => learningApi.updateSettings(b),
    onError: notifyWriteError,
    onSettled: () => { void qc.invalidateQueries({ queryKey: queryKeys.meStats }); },
  });
}
