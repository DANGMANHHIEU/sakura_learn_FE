import { expect, test } from '@playwright/test';
import { ADMIN, bearer, loginViaApi, openHome, registerViaApi, SEED } from './helpers';

test.describe('(b) Free bị chặn bài Pro — UI và API', () => {
  test('UI khóa + KHÔNG gọi chi tiết; API trực tiếp ⇒ 403 LESSON_REQUIRES_PRO', async ({ page }) => {
    const acc = await registerViaApi(page.request, 'free');
    const detailCalls: string[] = [];
    page.on('request', (r) => { if (r.url().includes(`/api/v1/lessons/${SEED.proN5}`)) detailCalls.push(r.url()); });

    await openHome(page, 'level=N5&tab=curriculum');
    const locked = page.locator('article[data-locked]');
    await expect(locked).toHaveCount(1);
    await expect(locked).toContainText('Cần gói Pro');
    await locked.getByRole('button', { name: /Mở khóa Pro/ }).click();
    await expect(page).toHaveURL(/\/pricing/);                       // dẫn tới bảng giá
    await expect(page.getByRole('dialog', { name: /Nâng cấp/ })).toBeVisible();
    expect(detailCalls, 'bài khóa không được tải chi tiết').toEqual([]);

    // API trực tiếp bằng token của chính user Free
    const r = await page.request.get(`/api/v1/lessons/${SEED.proN5}`, { headers: bearer(acc.accessToken) });
    expect(r.status()).toBe(403);
    const body = await r.json();
    expect(body.code).toBe('LESSON_REQUIRES_PRO');
    expect(JSON.stringify(body)).not.toMatch(/kanji|correctIndex|vocab/);

    // vào thẳng URL bài Pro ⇒ modal paywall (F5 giữ nguyên), không lộ nội dung
    await page.goto(`/lessons/${SEED.proN5}?level=N5&tab=curriculum`);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('region', { name: 'Nội dung gói Pro' })).toBeVisible();
    await expect(dialog).not.toContainText('Từ vựng');

    // 3 đường ghi chạm nội dung Pro cũng bị chặn (không ghi gì)
    const h = { headers: bearer(acc.accessToken) };
    const vocab = await (await page.request.get('/api/v1/levels/N5/flashcards', h)).json();
    expect((vocab as { lessonId: string }[]).every((c) => c.lessonId !== SEED.proN5)).toBe(true);
    expect((await page.request.put(`/api/v1/lessons/${SEED.proN5}/progress`, { ...h, data: { completed: true } })).status()).toBe(403);
    expect((await page.request.post(`/api/v1/quiz-questions/${SEED.proN5}/answers`, { ...h, data: { selectedIndex: 0 } })).status()).toBeGreaterThanOrEqual(403);
  });
});

test.describe('(d) student vào /admin ⇒ 403', () => {
  test('UI trang 403 và API /admin/stats ⇒ 403; admin vào được', async ({ page }) => {
    const acc = await registerViaApi(page.request, 'stu');
    const chunks: string[] = [];
    page.on('response', (r) => { if (/\/assets\/.*(Admin|admin|LessonForm).*\.js/.test(r.url())) chunks.push(r.url()); });
    await page.goto('/admin/lessons');
    await expect(page.getByRole('heading', { name: /không có quyền/i })).toBeVisible();
    await expect(page.getByText('403')).toBeVisible();
    expect(chunks, 'student không tải chunk admin').toEqual([]);
    await openHome(page);
    await expect(page.getByRole('link', { name: /Quản trị/ })).toHaveCount(0);

    const r = await page.request.get('/api/v1/admin/stats', { headers: bearer(acc.accessToken) });
    expect(r.status()).toBe(403);
    expect((await r.json()).code).toBe('FORBIDDEN');
    expect((await page.request.get('/api/v1/admin/lessons', { headers: bearer(acc.accessToken) })).status()).toBe(403);
    expect((await page.request.get('/api/v1/admin/stats')).status()).toBe(401);

    // admin thì vào được
    const tok = await loginViaApi(page.request, ADMIN.email, ADMIN.password);
    expect((await page.request.get('/api/v1/admin/stats', { headers: bearer(tok) })).status()).toBe(200);
  });
});

test.describe('(e) quiz không lộ đáp án', () => {
  test('không có correctIndex/explanation trước khi trả lời; sau đó có đáp án + toast XP', async ({ page }) => {
    const adminTok = await loginViaApi(page.request, ADMIN.email, ADMIN.password);
    // đáp án đúng lấy từ API admin (học viên không thể)
    const adminLesson = await (await page.request.get(`/api/v1/admin/lessons/${SEED.freeN5}`, { headers: bearer(adminTok) })).json();
    const correct: number = adminLesson.quizzes[0].correctIndex;
    const stu = await registerViaApi(page.request, 'quiz');          // đăng ký SAU admin: cookie jar giờ là của HỌC VIÊN

    const bodies: string[] = [];
    page.on('response', async (r) => {
      if (/\/api\/v1\/(lessons|levels)\//.test(r.url()) && r.request().method() === 'GET') bodies.push(await r.text().catch(() => ''));
    });
    await page.goto(`/?level=N5&tab=grammar&lesson=${SEED.freeN5}`);
    const quiz = page.getByRole('region', { name: 'Mini Quiz' });
    await expect(quiz).toBeVisible();
    expect(bodies.length).toBeGreaterThan(0);
    for (const b of bodies) expect(b).not.toMatch(/correctIndex|explanation|correct_index/);
    const direct = await page.request.get(`/api/v1/lessons/${SEED.freeN5}`, { headers: bearer(stu.accessToken) });
    expect(await direct.text()).not.toMatch(/correctIndex|explanation/);

    const answerReq = page.waitForResponse((r) => /\/quiz-questions\/.+\/answers/.test(r.url()) && r.request().method() === 'POST');
    await quiz.getByRole('button', { name: new RegExp(`^${'ABCD'[correct]}\\.`) }).first().click();
    const res = await (await answerReq).json();
    expect(res.correct).toBe(true);
    expect(res.correctIndex).toBe(correct);
    expect(res.xpAwarded).toBe(20);
    expect(typeof res.explanation).toBe('string');
    await expect(quiz.getByText('Chính xác')).toBeVisible();
    await expect(page.getByText('+20 XP').first()).toBeVisible();
    await expect(quiz.getByRole('button', { name: /đáp án đúng/ })).toBeVisible();
  });
});
