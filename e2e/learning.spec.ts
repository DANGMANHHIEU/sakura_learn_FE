import { expect, test } from '@playwright/test';
import { ADMIN, bearer, loginViaApi, openHome, registerViaApi, SEED } from './helpers';

test('(f) học trọn một bài: thẻ Đã thuộc (+10) → quiz đúng (+20) → hoàn thành bài (+50) ⇒ XP/streak header cập nhật', async ({ page }) => {
  const adminTok = await loginViaApi(page.request, ADMIN.email, ADMIN.password);
  const lesson = await (await page.request.get(`/api/v1/admin/lessons/${SEED.freeN5}`, { headers: bearer(adminTok) })).json();
  const correct: number = lesson.quizzes[0].correctIndex;
  await registerViaApi(page.request, 'learn');                      // ghi đè cookie jar bằng HỌC VIÊN mới

  await openHome(page, 'level=N5&tab=flashcards');
  await expect(page.getByLabel(/Tổng 0 XP/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chuỗi học 0 ngày' })).toBeVisible();

  // thẻ: Đã thuộc ⇒ +10 XP
  await page.getByRole('button', { name: /Đã thuộc \(\+10 XP\)/ }).click();
  await expect(page.getByText('+10 XP').first()).toBeVisible();
  await expect(page.getByLabel('Tổng 10 XP')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chuỗi học 1 ngày' })).toBeVisible();   // streak bắt đầu theo giờ VN
  await expect(page.getByTestId('total-xp')).toHaveText('10');

  // quiz đúng ⇒ +20
  await page.getByRole('tab', { name: /Ngữ pháp/ }).click();
  const quiz = page.getByRole('region', { name: 'Mini Quiz' });
  await quiz.getByRole('button', { name: new RegExp(`^${'ABCD'[correct]}\\.`) }).first().click();
  await expect(page.getByLabel('Tổng 30 XP')).toBeVisible();

  // hoàn thành bài ⇒ +50; hoàn thành lại không cộng thêm
  await page.goto(`/lessons/${SEED.freeN5}?level=N5&tab=curriculum`);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Đánh dấu hoàn thành \(\+50 XP\)/ }).click();
  await expect(page.getByLabel('Tổng 80 XP')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Đã hoàn thành bài học/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('article').filter({ hasText: 'Đã hoàn thành' })).toHaveCount(1);
  await expect(page.getByTestId('total-xp')).toHaveText('80');

  // F5: dữ liệu đến từ server (nguồn sự thật), không phải cache cục bộ
  await page.reload();
  await expect(page.getByLabel('Tổng 80 XP')).toBeVisible();
  const stats = await (await page.request.get('/api/v1/me/stats', { headers: bearer(await (async () => { const r = await page.request.post('/api/v1/auth/refresh'); return (await r.json()).accessToken as string; })()) })).json();
  expect(stats.xp).toBe(80);
  expect(stats.streakDays).toBe(1);
  expect(stats.completedLessonIds).toContain(SEED.freeN5);
});
