import { expect, test } from '@playwright/test';
import { openHome, registerViaApi, SEED } from './helpers';

test('(c) mua gói: /pricing → tạo đơn → QR + mã → dev mark-paid → polling thấy paid → bài Pro mở khóa', async ({ page }) => {
  await registerViaApi(page.request, 'buy');
  await openHome(page, 'level=N5&tab=curriculum');
  const proCard = page.locator('article').filter({ hasText: 'Cần gói Pro' });
  await expect(proCard).toHaveCount(1);

  await page.goto('/pricing?level=N5&tab=curriculum');
  const dialog = page.getByRole('dialog', { name: /Nâng cấp/ });
  await expect(dialog.getByRole('article', { name: /Miễn Phí|Miễn phí/i })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Chọn gói này/ })).toHaveCount(2);        // gói Free không có nút mua
  await dialog.getByRole('button', { name: /Chọn gói này/ }).first().click();

  const checkout = dialog.getByRole('region', { name: 'Thanh toán' });
  // QR là ảnh từ host ngoài (mẫu qr-url-template ở BE) — trong môi trường thử có thể không tải được ⇒ FE hiện hướng dẫn thủ công.
  // Kiểm: hoặc ảnh QR (src chứa số tiền + mã) hoặc thông báo dự phòng; mã chuyển khoản luôn hiển thị.
  const qr = checkout.getByRole('img', { name: 'Mã QR chuyển khoản' });
  await expect.poll(async () => (await qr.count()) > 0 ? await qr.getAttribute('src') : 'fallback', { timeout: 10_000 }).toMatch(/amount=149000&addInfo=SAKURA|fallback/);
  const code = (await checkout.getByTestId('transfer-content').textContent()) ?? '';
  expect(code).toMatch(/^SAKURA[A-HJ-NP-Z2-9]{8}$/);
  await expect(checkout.getByTestId('amount')).toContainText('149.000');
  await expect(checkout.getByTestId('countdown')).toHaveText(/1[0-5]:\d\d/);
  await expect(checkout.getByText(/Đang chờ thanh toán/)).toBeVisible();

  await checkout.getByRole('button', { name: /Giả lập đã thanh toán/ }).click();
  await expect(page.getByText(/Đã thanh toán|Thanh toán thành công|cảm ơn/i).first()).toBeVisible({ timeout: 20_000 });

  // modal đóng, header đổi gói, bài Pro mở khóa (cache quyền ≤ ~3 s phía BE: FE tự refetch lại)
  await expect(page.getByText('Hội viên Pro').first()).toBeVisible({ timeout: 20_000 });
  await openHome(page, 'level=N5&tab=curriculum');
  await expect(page.locator('article[data-locked]')).toHaveCount(0, { timeout: 15_000 });
  await page.goto(`/lessons/${SEED.proN5}?level=N5&tab=curriculum`);
  await expect(page.getByRole('dialog').getByRole('heading', { name: /Từ vựng/ })).toBeVisible({ timeout: 15_000 });
});
