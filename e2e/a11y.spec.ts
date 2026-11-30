import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN, loginViaApi, openHome, registerViaApi, SEED } from './helpers';

/** WCAG 2.1 AA bằng axe-core trên các trang chính với BE thật. Không còn vi phạm serious/critical. */
async function audit(page: Page, name: string) {
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = res.violations.map((v) => `${v.impact} ${v.id} ×${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " " + n.html.slice(0, 160) + " :: " + (n.any[0]?.message ?? "").slice(0, 200)).join(" | ")}`);
  if (summary.length) console.log(`[axe] ${name}: ${summary.join('\n        ')}`);
  console.log(`[axe] ${name}: ${res.violations.length} vi phạm (serious/critical: ${bad.length}), ${res.passes.length} luật đạt`);
  expect(bad, `${name}: ${JSON.stringify(bad.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })), null, 1)}`).toEqual([]);
  // Mục tiêu chặt hơn: không còn vi phạm nào (kể cả moderate/minor) ở các trang này
  expect(res.violations.map((v) => v.id), `${name}: vi phạm còn lại`).toEqual([]);
}

test.describe('a11y (axe-core, WCAG 2.1 AA)', () => {
  test('đăng nhập & đăng ký', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, 'login');
    await page.goto('/register');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, 'register');
  });

  test('lỗi form đăng nhập có aria-describedby/role=alert', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /đăng nhập/i }).click();
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
    await audit(page, 'login-errors');
  });

  test('học viên: các tab, modal bài, pricing', async ({ page }) => {
    const request = page.request;   // cùng cookie jar với trang
    await registerViaApi(request, 'a11y');
    await openHome(page, 'level=N5&tab=curriculum');
    await expect(page.getByRole('article').first()).toBeVisible();
    await audit(page, 'home/curriculum');

    await page.getByRole('tab', { name: /Flashcard/ }).click();
    await expect(page.getByRole('tabpanel')).toBeVisible();
    await audit(page, 'home/flashcards');

    await page.getByRole('tab', { name: /Ngữ pháp/ }).click();
    await expect(page.getByRole('tabpanel')).toBeVisible();
    await audit(page, 'home/grammar');

    await page.goto(`/lessons/${SEED.freeN5}?level=N5&tab=curriculum`);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { level: 2 })).toBeVisible();
    await audit(page, 'modal-lesson');

    await page.goto('/pricing?level=N5&tab=curriculum');
    await expect(page.getByRole('dialog', { name: /Nâng cấp/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Chọn gói này/ }).first()).toBeVisible();
    await audit(page, 'modal-pricing');

    await page.getByRole('button', { name: /Chọn gói này/ }).first().click();
    await expect(page.getByText(/SAKURA[A-Z0-9]{8}/)).toBeVisible();
    await audit(page, 'modal-checkout');
  });

  test('admin: bảng + form + import', async ({ page }) => {
    const request = page.request;   // cùng cookie jar với trang
    await loginViaApi(request, ADMIN.email, ADMIN.password);
    await page.goto('/admin/lessons');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    await audit(page, 'admin/table');

    await page.goto('/admin/lessons/new');
    await expect(page.getByRole('dialog')).toBeVisible();
    await audit(page, 'admin/form');
  });

  test('trang 403 và 404', async ({ page }) => {
    const request = page.request;   // cùng cookie jar với trang
    await registerViaApi(request, 'a11y403');
    await page.goto('/admin/lessons');
    await expect(page.getByText(/403|không có quyền/i).first()).toBeVisible();
    await audit(page, '403');
    await page.goto('/khong-ton-tai');
    await audit(page, '404');
  });
});
