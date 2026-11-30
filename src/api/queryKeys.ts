export const queryKeys = {
  me: ['me'] as const,
  meStats: ['me', 'stats'] as const,
  levels: ['levels'] as const,
  lessons: (level: string) => ['lessons', level] as const,
  lesson: (id: string) => ['lesson', id] as const,
  flashcards: (level: string) => ['flashcards', level] as const,
  plans: ['plans'] as const,
  /** Tiền tố chung của mọi truy vấn admin — invalidate một phát sau khi ghi. */
  admin: ['admin'] as const,
  adminStats: ['admin', 'stats'] as const,
  adminSkills: ['admin', 'skills'] as const,
  adminLessons: (params: object) => ['admin', 'lessons', params] as const,
  adminLesson: (id: string) => ['admin', 'lesson', id] as const,
};
