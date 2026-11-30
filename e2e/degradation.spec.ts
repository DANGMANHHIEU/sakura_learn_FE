import { expect, test } from '@playwright/test';
import { openHome, registerViaApi } from './helpers';

test.describe('(h) suy giảm / 503', () => {
  test('503 DEPENDENCY_UNAVAILABLE ⇒ khối lỗi + Thử lại; bấm Thử lại thành công', async ({ page }) => {
    await registerViaApi(page.request, 'deg');
    let fail = true;
    await page.route('**/api/v1/levels/N5/lessons', async (route) => {
      if (fail) {
        await route.fulfill({
          status: 503, contentType: 'application/problem+json', headers: { 'Retry-After': '1' },
          body: JSON.stringify({ title: 'Dịch vụ phụ thuộc không khả dụng', status: 503, code: 'DEPENDENCY_UNAVAILABLE', detail: 'content' }),
        });
      } else await route.continue();
    });
    await page.goto('/?level=N5&tab=curriculum');
    const alert = page.getByRole('alert').filter({ hasText: /bận|thử lại|không khả dụng/i });
    await expect(alert).toBeVisible({ timeout: 20_000 });
    fail = false;
    await alert.getByRole('button', { name: 'Thử lại' }).click();
    await expect(page.getByRole('article').first()).toBeVisible();
  });

  test('X-Degraded ⇒ banner "Đang đồng bộ…"; không còn khi dữ liệu đầy đủ', async ({ page }) => {
    await registerViaApi(page.request, 'degb');
    let degraded = true;
    await page.route('**/api/v1/levels/N5/lessons', async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, headers: { ...res.headers(), ...(degraded ? { 'x-degraded': 'billing,learning' } : {}) } });
    });
    await openHome(page, 'level=N5&tab=curriculum');
    await expect(page.getByRole('status').filter({ hasText: /Đang đồng bộ/ })).toBeVisible();
    degraded = false;
    await expect(page.getByRole('status').filter({ hasText: /Đang đồng bộ/ })).toHaveCount(0, { timeout: 20_000 });
  });

  test('ghi bị 503 ⇒ hoàn tác optimistic + toast, an toàn thử lại', async ({ page }) => {
    await registerViaApi(page.request, 'degw');
    await page.route('**/api/v1/cards/*/progress', (route) => route.fulfill({
      status: 503, contentType: 'application/problem+json', headers: { 'Retry-After': '1' },
      body: JSON.stringify({ title: 'busy', status: 503, code: 'DEPENDENCY_UNAVAILABLE' }),
    }));
    await openHome(page, 'level=N5&tab=flashcards');
    await page.getByRole('button', { name: /Đã thuộc \(\+10 XP\)/ }).click();
    await expect(page.getByText(/bận|thử lại/i).first()).toBeVisible();
    await expect(page.getByLabel('Tổng 0 XP')).toBeVisible();                       // không cộng XP giả
  });
});
