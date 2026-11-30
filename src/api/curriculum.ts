import type { Flashcard, JlptLevel, JlptLevelMeta, LessonDetail, LessonSummary } from '@/types/curriculum';
import { api } from './client';

/** Các endpoint học viên (FE.md §10.1). Quiz trả về KHÔNG có đáp án — chấm điểm ở Bước 4. */
export const curriculumApi = {
  levels: () => api.get<JlptLevelMeta[]>('/levels'),
  lessons: (level: JlptLevel) => api.get<LessonSummary[]>(`/levels/${level}/lessons`),
  lesson: (id: string) => api.get<LessonDetail>(`/lessons/${id}`),
  flashcards: (level: JlptLevel) => api.get<Flashcard[]>(`/levels/${level}/flashcards`),
};
