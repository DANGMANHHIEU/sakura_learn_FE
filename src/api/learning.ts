import type { MeSettings, MeStats, QuizAnswerResult, XpResult } from '@/types/curriculum';
import { api } from './client';

/** Endpoint học tập của học viên (BE: learning). XP idempotent ở BE (`xpAwarded` = 0 nếu đã nhận). */
export const learningApi = {
  stats: () => api.get<MeStats>('/me/stats'),
  setCardStatus: (vocabId: string, status: 'mastered' | 'review') => api.put<XpResult>(`/cards/${vocabId}/progress`, { status }),
  setLessonCompleted: (lessonId: string, completed: boolean) => api.put<XpResult>(`/lessons/${lessonId}/progress`, { completed }),
  answerQuiz: (questionId: string, selectedIndex: number) => api.post<QuizAnswerResult>(`/quiz-questions/${questionId}/answers`, { selectedIndex }),
  updateSettings: (b: Partial<MeSettings>) => api.patch<MeSettings>('/me/settings', b),
};
