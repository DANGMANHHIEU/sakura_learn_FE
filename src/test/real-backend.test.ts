import { http, passthrough } from 'msw';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import type { AuthResponse, Flashcard, JlptLevelMeta, LessonDetail, LessonSummary, Me, MeStats, Order, Plan, QuizAnswerResult, XpResult } from '@/types/curriculum';

/**
 * Chạy `apiClient` THẬT của FE với backend THẬT (không MSW). Mặc định BỎ QUA; bật bằng:
 *   REAL_BE=1 pnpm test src/test/real-backend.test.ts        (backend ở http://localhost:8080, profile dev + dữ liệu mẫu)
 * Không thay thế kiểm thử bằng trình duyệt thật: Node fetch không có cookie jar nên không thử vòng refresh bằng cookie.
 */
const BASE = process.env.REAL_BE_URL ?? 'http://localhost:8080';
describe.runIf(process.env.REAL_BE)('FE apiClient ↔ backend thật', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_API_BASE_URL', BASE);
    server.use(http.all(`${BASE}/*`, () => passthrough()));
  });
  afterAll(() => vi.unstubAllEnvs());

  it('login → me → levels → bài → 403 Pro → flashcard', async () => {
    const auth = await api.post<AuthResponse>('/auth/login', { email: 'student@sakura.vn', password: 'password123' }, { auth: false });
    useAuthStore.getState().setSession(auth.accessToken);

    const me = await api.get<Me>('/me');
    expect(me).toMatchObject({ email: 'student@sakura.vn', role: 'student', subscription: { tier: 'free' } });

    const levels = await api.get<JlptLevelMeta[]>('/levels');
    expect(levels.map((l) => l.level)).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);

    const lessons = await api.get<LessonSummary[]>('/levels/N5/lessons');
    expect(lessons.map((l) => l.locked)).toEqual([false, true]);
    expect(useUiStore.getState().degraded).toEqual([]);

    const free = await api.get<LessonDetail>(`/lessons/${lessons[0]!.id}`);
    expect(free.quizzes[0]!.options).toHaveLength(4);
    expect(JSON.stringify(free)).not.toMatch(/correctIndex|explanation/);

    await expect(api.get(`/lessons/${lessons[1]!.id}`)).rejects.toMatchObject({ status: 403, code: 'LESSON_REQUIRES_PRO' });
    await expect(api.get('/levels/N9/lessons')).rejects.toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });

    const cards = await api.get<Flashcard[]>('/levels/N5/flashcards');
    expect(new Set(cards.map((c) => c.lessonId))).toEqual(new Set([lessons[0]!.id]));
  });

  it('sai mật khẩu ⇒ ApiError INVALID_CREDENTIALS; không token ⇒ 401 UNAUTHENTICATED', async () => {
    await expect(api.post('/auth/login', { email: 'student@sakura.vn', password: 'sai' }, { auth: false })).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    useAuthStore.setState({ accessToken: null, status: 'anonymous' });
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 });
  });
});

/** Luồng học + mua gói với BE thật (Bước 4–5). Mỗi lần chạy dùng tài khoản MỚI nên lặp lại được. */
describe.runIf(process.env.REAL_BE)('FE apiClient ↔ backend thật: học tập và thanh toán', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_API_BASE_URL', BASE);
    server.use(http.all(`${BASE}/*`, () => passthrough()));
  });
  afterAll(() => vi.unstubAllEnvs());

  it('đăng ký → học thẻ/quiz/bài (XP idempotent) → /me/stats; bài Pro chặn cả 3 thao tác ghi; mua gói bằng dev mark-paid ⇒ bài Pro mở', async () => {
    const email = `fe.real.${Date.now()}@example.com`;
    const auth = await api.post<AuthResponse>('/auth/register', { email, password: 'Secret#123', confirmPassword: 'Secret#123', fullName: 'FE Real' }, { auth: false });
    useAuthStore.getState().setSession(auth.accessToken);

    const lessons = await api.get<LessonSummary[]>('/levels/N5/lessons');
    const free = lessons.find((l) => !l.locked)!;
    const pro = lessons.find((l) => l.locked)!;
    const detail = await api.get<LessonDetail>(`/lessons/${free.id}`);
    const vocabId = detail.vocab[0]!.id;
    const quizId = detail.quizzes[0]!.id;

    // thẻ: +10 một lần
    expect(await api.put<XpResult>(`/cards/${vocabId}/progress`, { status: 'mastered' })).toEqual({ xpAwarded: 10, totalXp: 10 });
    expect((await api.put<XpResult>(`/cards/${vocabId}/progress`, { status: 'mastered' })).xpAwarded).toBe(0);
    // quiz: thử lần lượt tới khi đúng ⇒ +20 một lần; trả đáp án cả khi sai
    let right: QuizAnswerResult | undefined;
    for (let i = 0; i < 4 && !right?.correct; i++) {
      right = await api.post<QuizAnswerResult>(`/quiz-questions/${quizId}/answers`, { selectedIndex: i });
      expect(typeof right.correctIndex).toBe('number');
      expect(typeof right.explanation).toBe('string');
    }
    expect(right!.correct).toBe(true);
    expect(right!.xpAwarded).toBe(20);
    expect((await api.post<QuizAnswerResult>(`/quiz-questions/${quizId}/answers`, { selectedIndex: right!.correctIndex })).xpAwarded).toBe(0);
    // bài: +50 một lần; bỏ hoàn thành không đụng XP
    expect((await api.put<XpResult>(`/lessons/${free.id}/progress`, { completed: true })).xpAwarded).toBe(50);
    expect((await api.put<XpResult>(`/lessons/${free.id}/progress`, { completed: false })).xpAwarded).toBe(0);
    expect((await api.put<XpResult>(`/lessons/${free.id}/progress`, { completed: true })).xpAwarded).toBe(0);

    const stats = await api.get<MeStats>('/me/stats');
    expect(stats).toMatchObject({ xp: 80, streakDays: 1, completedLessonIds: [free.id], daily: { cardsDone: 2, cardsGoal: 20, listeningGoal: 10 } });
    expect((await api.get<LessonSummary[]>('/levels/N5/lessons')).find((l) => l.id === free.id)!.completed).toBe(true);
    const cards = await api.get<Flashcard[]>('/levels/N5/flashcards');
    expect(cards.find((c) => c.id === vocabId)!.status).toBe('mastered');

    // Free + nội dung Pro ⇒ 403 ở cả đường ghi, không có XP
    const proDetail = await api.get<LessonDetail>(`/lessons/${pro.id}`).catch((e: { status: number; code: string }) => e);
    expect(proDetail).toMatchObject({ status: 403, code: 'LESSON_REQUIRES_PRO' });
    await expect(api.put(`/lessons/${pro.id}/progress`, { completed: true })).rejects.toMatchObject({ status: 403, code: 'LESSON_REQUIRES_PRO' });
    await expect(api.put(`/cards/00000000-0000-4000-8000-000000001200/progress`, { status: 'mastered' })).rejects.toMatchObject({ status: 403 });
    expect((await api.get<MeStats>('/me/stats')).xp).toBe(80);

    // thanh toán
    const plans = await api.get<Plan[]>('/plans');
    expect(plans.map((p) => p.code)).toEqual(['free', 'pro_1m', 'pro_1y']);
    expect(plans[0]!.purchasable).toBe(false);
    await expect(api.post('/orders', { planId: plans[0]!.id })).rejects.toMatchObject({ status: 422, code: 'PLAN_NOT_PURCHASABLE' });
    const o1 = await api.post<Order>('/orders', { planId: plans[1]!.id });
    expect(o1).toMatchObject({ status: 'pending', amountVnd: 149000 });
    expect(o1.transferContent).toMatch(/^SAKURA[A-Z2-9]{8}$/);
    expect((await api.post<Order>('/orders', { planId: plans[1]!.id })).id).toBe(o1.id);          // idempotent
    expect((await api.get<Me>('/me')).subscription.tier).toBe('free');
    expect((await api.post<{ result: string }>(`/dev/orders/${o1.id}/mark-paid`)).result).toBe('matched');
    expect((await api.get<Order>(`/orders/${o1.id}`)).status).toBe('paid');
    // Quyền có hiệu lực trong ≤ ~3 s (cache quyền ở content): thử lại như FE làm
    let unlocked = false;
    for (let i = 0; i < 12 && !unlocked; i++) {
      unlocked = await api.get<LessonDetail>(`/lessons/${pro.id}`).then(() => true, () => false);
      if (!unlocked) await new Promise((r) => setTimeout(r, 500));
    }
    expect(unlocked).toBe(true);
    const me = await api.get<Me>('/me');
    expect(me.subscription.tier).toBe('pro');
    expect(me.subscription.endsAt).toBeTruthy();
    expect((await api.get<LessonSummary[]>('/levels/N5/lessons')).every((l) => !l.locked)).toBe(true);
    await api.post('/dev/me/downgrade');
  }, 60_000);
});

