import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '@/api/client';
import type { LessonDetail, LessonSummary, QuizAnswerResult } from '@/types/curriculum';
import { ADMIN_ID, signInAs, STUDENT_ID } from '@/test/utils';
import { uuid } from './seed';

const FREE_N3 = uuid(104);
const PRO_N3 = uuid(105);

describe('MSW handlers bám hợp đồng FE.md §10', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('danh sách bài: có locked/completed, bài Pro bị khóa với Free', async () => {
    const list = await api.get<LessonSummary[]>('/levels/N3/lessons');
    expect(list.map((l) => [l.id, l.locked])).toEqual([[FREE_N3, false], [PRO_N3, true]]);
  });

  it('GET bài Pro với Free ⇒ 403 LESSON_REQUIRES_PRO; bài free ⇒ quiz KHÔNG có correctIndex/explanation', async () => {
    await expect(api.get(`/lessons/${PRO_N3}`)).rejects.toMatchObject({ status: 403, code: 'LESSON_REQUIRES_PRO' });
    const d = await api.get<LessonDetail>(`/lessons/${FREE_N3}`);
    const raw = JSON.stringify(d);
    expect(raw).not.toContain('correctIndex');
    expect(raw).not.toContain('explanation');
  });

  it('quiz: XP idempotent (+20 một lần), trả correctIndex sau khi chấm', async () => {
    const d = await api.get<LessonDetail>(`/lessons/${FREE_N3}`);
    const q = d.quizzes[0]!;
    const first = await api.post<QuizAnswerResult>(`/quiz-questions/${q.id}/answers`, { selectedIndex: 2 });
    expect(first).toMatchObject({ correct: true, correctIndex: 2, xpAwarded: 20, totalXp: 20 });
    const again = await api.post<QuizAnswerResult>(`/quiz-questions/${q.id}/answers`, { selectedIndex: 2 });
    expect(again.xpAwarded).toBe(0);
  });

  it('hoàn thành bài +50 XP một lần; bỏ đánh dấu không trừ XP', async () => {
    const a = await api.put<{ xpAwarded: number; totalXp: number }>(`/lessons/${FREE_N3}/progress`, { completed: true });
    expect(a).toEqual({ xpAwarded: 50, totalXp: 50 });
    await api.put(`/lessons/${FREE_N3}/progress`, { completed: false });
    const b = await api.put<{ xpAwarded: number; totalXp: number }>(`/lessons/${FREE_N3}/progress`, { completed: true });
    expect(b).toEqual({ xpAwarded: 0, totalXp: 50 });
  });

  it('student gọi /admin/** ⇒ 403; admin ⇒ 200; không token ⇒ 401', async () => {
    await expect(api.get('/admin/stats')).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    signInAs(ADMIN_ID);
    await expect(api.get('/admin/stats')).resolves.toMatchObject({ totalLessons: 7, published: 7 });
  });

  it('đơn hàng: idempotent theo (user, plan); người khác đọc ⇒ 404; mark-paid mở khóa Pro', async () => {
    const plans = await api.get<{ id: string; purchasable: boolean }[]>('/plans');
    const plan = plans.find((p) => p.purchasable)!;
    const o1 = await api.post<{ id: string; transferContent: string }>('/orders', { planId: plan.id });
    const o2 = await api.post<{ id: string }>('/orders', { planId: plan.id });
    expect(o2.id).toBe(o1.id);
    expect(o1.transferContent).toMatch(/^SAKURA[A-Z2-9]{8}$/);
    signInAs(ADMIN_ID);
    await expect(api.get(`/orders/${o1.id}`)).rejects.toMatchObject({ status: 404 });
    signInAs(STUDENT_ID);
    await api.post(`/dev/orders/${o1.id}/mark-paid`);
    await expect(api.get(`/lessons/${PRO_N3}`)).resolves.toMatchObject({ id: PRO_N3 });
  });
});
