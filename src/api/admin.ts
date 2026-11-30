import type { JlptLevel, Skill, PublishStatus } from '@/types/curriculum';
import type {
  AdminLesson,
  AdminLessonRow,
  AdminListParams,
  AdminPage,
  AdminStats,
  ImportMode,
  ImportReport,
  LessonInput,
} from '@/types/admin';
import { api } from './client';

const qs = (p: AdminListParams) => {
  const s = new URLSearchParams();
  if (p.level) s.set('level', p.level);
  if (p.q?.trim()) s.set('q', p.q.trim());
  if (p.status) s.set('status', p.status);
  s.set('page', String(p.page ?? 0));
  s.set('size', String(p.size ?? 20));
  return s.toString();
};

/** Endpoint Admin CMS (FE.md §10.1) — mọi route cần ROLE_ADMIN. */
export const adminApi = {
  stats: () => api.get<AdminStats>('/admin/stats'),
  skills: () => api.get<Skill[]>('/admin/skills'),
  createSkill: (name: string) => api.post<Skill>('/admin/skills', { name }),
  list: (p: AdminListParams) => api.get<AdminPage<AdminLessonRow>>(`/admin/lessons?${qs(p)}`),
  get: (id: string) => api.get<AdminLesson>(`/admin/lessons/${id}`),
  create: (b: LessonInput) => api.post<AdminLesson>('/admin/lessons', b),
  update: (id: string, b: LessonInput) => api.put<AdminLesson>(`/admin/lessons/${id}`, b),
  /** Đúng MỘT trong hai trường. */
  patch: (id: string, b: { status: PublishStatus } | { accessTier: string }) => api.patch<AdminLesson>(`/admin/lessons/${id}`, b),
  remove: (id: string) => api.delete<void>(`/admin/lessons/${id}`),
  reorder: (level: JlptLevel, orderedIds: string[]) => api.put<void>('/admin/lessons/reorder', { level, orderedIds }),
  exportJson: () => api.download('/admin/lessons/export'),
  importJson: (file: File, mode: ImportMode, dryRun: boolean) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.upload<ImportReport>(`/admin/lessons/import?mode=${mode}&dryRun=${dryRun}`, fd);
  },
};
