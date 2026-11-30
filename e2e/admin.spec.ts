import { expect, test } from '@playwright/test';
import { ADMIN, bearer, loginViaApi, registerViaApi } from './helpers';

test('(g) admin: tạo bài (nháp) → xuất bản → học viên thấy → xóa mềm', async ({ page, browser }) => {
  const title = `E2E bài ${Date.now().toString(36)}`;
  await loginViaApi(page.request, ADMIN.email, ADMIN.password);

  // tạo nháp bằng form
  await page.goto('/admin/lessons?level=N1');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('link', { name: 'Đăng bài học mới' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Cấp độ').selectOption('N1');
  await dialog.getByLabel('Kỹ năng').selectOption({ index: 1 });
  await dialog.getByLabel('Tiêu đề *').fill(title);
  await dialog.getByLabel('Mô tả *').fill('Bài tạo bởi kiểm thử E2E');
  await dialog.getByLabel('Kanji *').fill('試験');
  await dialog.getByLabel('Hiragana *').fill('しけん');
  await dialog.getByLabel('Nghĩa *', { exact: true }).fill('kỳ thi');
  await dialog.getByLabel('Mẫu cấu trúc *').fill('～ことになる');
  await dialog.getByLabel('Cách chia *').fill('V辞書形 + ことになる');
  await dialog.getByLabel('Ý nghĩa *', { exact: true }).last().fill('được quyết định là');
  await dialog.getByLabel('Câu hỏi *').fill('（　）に入る語は？');
  for (const [i, L] of ['A', 'B', 'C', 'D'].entries()) await dialog.getByLabel(`Đáp án ${L}`, { exact: true }).fill(`lựa chọn ${i}`);
  await dialog.getByLabel('Đáp án đúng của câu 1 là B').check();

  // Enter trong ô nhập KHÔNG submit
  await dialog.getByLabel('Tiêu đề *').press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(dialog).toHaveCount(0);

  const row = page.getByRole('row').filter({ hasText: title });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Bản nháp');

  // học viên (context riêng) CHƯA thấy bài nháp
  const stuCtx = await browser.newContext();
  const stu = await stuCtx.newPage();
  await registerViaApi(stu.request, 'adm-stu');
  const listTitles = async () => {
    const r = await stu.request.get('/api/v1/levels/N1/lessons', { headers: bearer(await (async () => (await (await stu.request.post('/api/v1/auth/refresh')).json()).accessToken as string)()) });
    return ((await r.json()) as { title: string }[]).map((l) => l.title);
  };
  expect(await listTitles()).not.toContain(title);

  // xuất bản bằng nút đổi nhanh
  await row.getByRole('button', { name: /Trạng thái: Bản nháp/ }).click();
  await expect(row).toContainText('Đã xuất bản');

  // học viên thấy sau tối đa vài chục giây (BFF cache làm mới nền 10 s)
  await expect.poll(listTitles, { timeout: 45_000, intervals: [2_000] }).toContain(title);
  await stu.goto('/?level=N1&tab=curriculum');
  await expect(stu.getByRole('heading', { name: title })).toBeVisible({ timeout: 30_000 });

  // xóa mềm qua hộp thoại xác nhận
  await row.getByRole('button', { name: `Xóa bài ${title}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: title })).toHaveCount(0);
  await expect.poll(listTitles, { timeout: 45_000, intervals: [2_000] }).not.toContain(title);
  await stuCtx.close();
});
