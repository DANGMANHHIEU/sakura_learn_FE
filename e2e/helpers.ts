import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const ADMIN = { email: 'admin@sakura.vn', password: 'admin12345' };
export const SEED = {
  freeN5: '00000000-0000-4000-8000-000000000101',
  proN5: '00000000-0000-4000-8000-000000000102',
};

export interface Account { email: string; password: string; fullName: string; accessToken: string }

/** POST với tự chờ khi BE trả 429 (rate limit dev: đăng ký 5/phút/IP, đăng nhập 20/phút/IP). */
export async function postWithBackoff(request: APIRequestContext, url: string, data: unknown) {
  for (let i = 0; i < 8; i++) {
    const r = await request.post(url, { data });
    if (r.status() !== 429) return r;
    const wait = Number(r.headers()['retry-after'] ?? 15);
    await new Promise((res) => setTimeout(res, (Math.min(wait, 65) + 1) * 1000));
  }
  throw new Error(`429 kéo dài: ${url}`);
}

/** Đăng ký tài khoản MỚI (email ngẫu nhiên) qua API. Cookie refresh được lưu vào cookie jar của context ⇒ trang tự khôi phục phiên. */
export async function registerViaApi(request: APIRequestContext, prefix = 'e2e'): Promise<Account> {
  const email = `${prefix}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const password = 'Secret#12345';
  const fullName = `E2E ${prefix}`;
  const r = await postWithBackoff(request, '/api/v1/auth/register', { email, password, confirmPassword: password, fullName });
  expect(r.status(), await r.text()).toBe(201);
  const { accessToken } = (await r.json()) as { accessToken: string };
  return { email, password, fullName, accessToken };
}

export async function loginViaApi(request: APIRequestContext, email: string, password: string): Promise<string> {
  const r = await postWithBackoff(request, '/api/v1/auth/login', { email, password });
  expect(r.status(), await r.text()).toBe(200);
  return ((await r.json()) as { accessToken: string }).accessToken;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Mở trang học viên ở cấp/tab cho trước và chờ danh sách bài xuất hiện. */
export async function openHome(page: Page, query = 'level=N5&tab=curriculum') {
  await page.goto(`/?${query}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Xin chào');
}
