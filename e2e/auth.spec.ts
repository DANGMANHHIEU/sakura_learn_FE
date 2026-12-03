import { expect, test } from '@playwright/test';

test.describe('(a) đăng ký → đăng xuất → đăng nhập, F5 giữ phiên', () => {
  test('luồng đầy đủ qua giao diện + refresh cookie', async ({ page }) => {
    const email = `e2e.auth.${Date.now().toString(36)}@example.com`;
    const password = 'Secret#12345';

    // đăng ký
    await page.goto('/register');
    await page.getByLabel('Họ và tên').fill('Người Dùng E2E');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel(/Mật khẩu/).fill(password);
    await page.getByLabel('Nhập lại mật khẩu').fill(password);
    await page.getByRole('button', { name: 'Đăng ký' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Xin chào, Người Dùng E2E');

    // cookie refresh: HttpOnly (JS không đọc được), đúng Path
    const cookies = await page.context().cookies();
    const refresh = cookies.find((c) => c.name === 'refresh_token');
    expect(refresh?.httpOnly).toBe(true);
    expect(refresh?.path).toBe('/api/v1/auth');
    expect(await page.evaluate(() => document.cookie)).not.toContain('refresh_token');

    // F5 giữ phiên (access token chỉ nằm RAM ⇒ khôi phục bằng refresh cookie)
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Xin chào, Người Dùng E2E');

    // đăng xuất ⇒ về /login; F5 không còn phiên; vào trang bảo vệ ⇒ /login?next=
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login\?next=/);

    // đăng nhập lại
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mật khẩu').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Xin chào, Người Dùng E2E');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Xin chào');
  });

  test('sai mật khẩu: một thông báo chung, không lộ email có tồn tại hay không', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('student@sakura.vn');
    await page.getByLabel('Mật khẩu').fill('sai-mat-khau-xyz');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    const a = (await page.getByRole('alert').first().textContent()) ?? '';
    await page.getByLabel('Email').fill(`khongco.${Date.now()}@example.com`);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('alert').first()).toHaveText(a);
    expect(a.length).toBeGreaterThan(5);
  });
});
