import { describe, expect, it } from 'vitest';
import { api } from '@/api/client';
import { ADMIN_ID, signInAs, STUDENT_ID } from '@/test/utils';
import { uuid } from './seed';
import fixtures from './__fixtures__/be-contract.json';

/**
 * Hợp đồng FE ↔ BE: `__fixtures__/be-contract.json` là phản hồi THẬT của backend (ghi ngày 2026-11-23, Bước 3).
 * MSW phải có cùng tập khóa với backend — nếu không, FE có thể phụ thuộc vào trường chỉ có ở mock (hoặc ngược lại).
 * Khi BE đổi hợp đồng: chụp lại fixture (xem README) rồi sửa MSW cho khớp.
 */
const keys = (o: object) => Object.keys(o).sort();

/** `optional`: khóa BE chỉ gửi khi có giá trị (null bị lược bỏ — spring.jackson non_null). */
function sameShape(real: object, mock: object, optional: string[] = []) {
  const r = keys(real).filter((k) => !optional.includes(k));
  const m = keys(mock).filter((k) => !optional.includes(k));
  expect(m).toEqual(r);
  for (const k of keys(mock)) expect([...keys(real), ...optional]).toContain(k); // mock không thêm khóa lạ
}

describe('MSW khớp phản hồi thật của backend', () => {
  it('login/refresh: accessToken + tokenType + expiresIn', async () => {
    const res = await api.post<object>('/auth/login', { email: 'student@sakura.vn', password: 'password123' }, { auth: false });
    sameShape(fixtures.login, res);
  });

  it('GET /me, /levels, danh sách bài, chi tiết bài', async () => {
    signInAs(STUDENT_ID);
    sameShape(fixtures.me, await api.get<object>('/me'), ['avatarUrl']);
    expect(keys((await api.get<{ subscription: object }>('/me')).subscription)).toEqual(['tier']);       // Free: không có endsAt
    sameShape(fixtures.level, (await api.get<object[]>('/levels'))[0]!);
    const list = await api.get<object[]>('/levels/N5/lessons');
    sameShape(fixtures.lessonSummary, list[0]!);
    const d = await api.get<{ vocab: object[]; grammars: object[]; quizzes: object[] }>(`/lessons/${uuid(101)}`);
    sameShape(fixtures.lessonDetail, d);
    sameShape(fixtures.lessonDetail.vocab[0]!, d.vocab[0]!, ['romaji', 'hanViet', 'exampleJp', 'exampleVi', 'tip', 'audioUrl']);
    sameShape(fixtures.lessonDetail.grammars[0]!, d.grammars[0]!, ['nuance', 'exampleJp', 'exampleVi']);
    sameShape(fixtures.lessonDetail.quizzes[0]!, d.quizzes[0]!, ['hint']);
  });

  it('flashcard: vocab + lessonId (+ status chỉ khi đã học)', async () => {
    signInAs(STUDENT_ID);
    const cards = await api.get<object[]>('/levels/N5/flashcards');
    sameShape(fixtures.flashcard, cards[0]!, ['romaji', 'hanViet', 'exampleJp', 'exampleVi', 'tip', 'audioUrl', 'status']);
  });

  it('lỗi RFC 7807: title/status/code/requestId; 422 kèm fieldErrors', async () => {
    signInAs(STUDENT_ID);
    const required = ['code', 'requestId', 'status', 'title'];
    for (const f of [fixtures.problem403, fixtures.problem422, fixtures.problem401]) expect(keys(f)).toEqual(expect.arrayContaining(required));
    const e403 = (await api.get(`/lessons/${uuid(102)}`).catch((e: { problem: object }) => e.problem)) as object;
    expect(keys(e403)).toEqual(expect.arrayContaining(required));
    expect(e403).toMatchObject({ status: 403, code: fixtures.problem403.code });
    expect(fixtures.problem422.fieldErrors[0]).toEqual({ field: expect.any(String), message: expect.any(String) });
  });

  it('Bước 4: /me/stats, xpResult, quiz answer, settings', async () => {
    signInAs(STUDENT_ID);
    sameShape(fixtures.stats, await api.get<object>('/me/stats'), ['daily']);
    sameShape(fixtures.stats.daily, (await api.get<{ daily: object }>('/me/stats')).daily);
    sameShape(fixtures.cardProgress, await api.put<object>(`/cards/${uuid(1100)}/progress`, { status: 'mastered' }));
    sameShape(fixtures.lessonProgress, await api.put<object>(`/lessons/${uuid(101)}/progress`, { completed: true }));
    const q = (await api.get<{ quizzes: { id: string }[] }>(`/lessons/${uuid(101)}`)).quizzes[0]!;
    sameShape(fixtures.quizAnswer, await api.post<object>(`/quiz-questions/${q.id}/answers`, { selectedIndex: 0 }));
    sameShape(fixtures.settings, await api.patch<object>('/me/settings', { dailyCardsGoal: 30 }));
  });

  it('Bước 5: plans (bỏ khóa null), order, dev mark-paid/downgrade', async () => {
    signInAs(STUDENT_ID);
    const plans = await api.get<{ id: string; code: string }[]>('/plans');
    sameShape(fixtures.planFree, plans[0]!);
    sameShape(fixtures.plan, plans[1]!);
    const o = await api.post<{ id: string }>('/orders', { planId: plans[1]!.id });
    sameShape(fixtures.order, o);
    sameShape(fixtures.devMarkPaid, await api.post<object>(`/dev/orders/${o.id}/mark-paid`));
    sameShape(fixtures.devDowngrade, await api.post<object>('/dev/me/downgrade'));
  });
});

describe('Bước 6: Admin CMS khớp phản hồi thật của backend', () => {
  it('stats, danh sách (AdminLessonRow), chi tiết (có đáp án), skills', async () => {
    signInAs(ADMIN_ID);
    sameShape(fixtures.adminStats, await api.get<object>('/admin/stats'));
    const page = await api.get<{ content: object[] }>('/admin/lessons?level=N5&size=1');
    sameShape(fixtures.adminPage, page, ['content']);
    sameShape(fixtures.adminRow, page.content[0]!, ['firstGrammar']);
    const d = await api.get<{ vocab: object[]; grammars: object[]; quizzes: object[] }>(`/admin/lessons/${uuid(101)}`);
    sameShape(fixtures.adminLesson, d);
    sameShape(fixtures.adminLesson.vocab[0]!, d.vocab[0]!, ['romaji', 'hanViet', 'exampleJp', 'exampleVi', 'tip', 'audioUrl']);
    sameShape(fixtures.adminLesson.grammars[0]!, d.grammars[0]!, ['nuance', 'exampleJp', 'exampleVi']);
    sameShape(fixtures.adminLesson.quizzes[0]!, d.quizzes[0]!, ['hint', 'explanation']);
    expect(JSON.stringify(d.quizzes[0])).toContain('correctIndex');
    sameShape(fixtures.adminSkill, (await api.get<object[]>('/admin/skills'))[0]!);
  });

  it('reorder sai tập ⇒ 422 cùng khung lỗi; báo cáo nhập có đúng khóa', async () => {
    signInAs(ADMIN_ID);
    const e = (await api.put('/admin/lessons/reorder', { level: 'N5', orderedIds: [uuid(101)] }).catch((x: { problem: object }) => x.problem)) as object;
    expect(keys(e)).toEqual(expect.arrayContaining(['code', 'fieldErrors', 'requestId', 'status', 'title']));
    expect(e).toMatchObject({ status: 422, code: fixtures.adminReorder422.code });
    expect(keys(fixtures.importReport)).toEqual(['errors', 'toCreate', 'toSoftDelete', 'toUpdate']);
  });
});
