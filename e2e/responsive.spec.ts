import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN, loginViaApi, openHome, registerViaApi, SEED } from './helpers';

const VIEWPORTS = [
  { name: 'phone-360', width: 360, height: 740 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1280', width: 1280, height: 800 },
];

/** Không cuộn ngang ở cấp trang (cuộn ngang trong vùng riêng như bảng admin là chấp nhận được). */
async function noPageHScroll(page: Page, label: string) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(o.sw, `${label}: scrollWidth ${o.sw} > clientWidth ${o.cw}`).toBeLessThanOrEqual(o.cw + 1);
}

async function axeClean(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), label).toEqual([]);
}

for (const vp of VIEWPORTS) {
  test.describe(`responsive ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('học viên: không cuộn ngang, modal bài/pricing cuộn được trong khung nhìn, axe sạch', async ({ page }) => {
      await registerViaApi(page.request, `rsp${vp.width}`);
      for (const tab of ['curriculum', 'flashcards', 'grammar']) {
        await openHome(page, `level=N5&tab=${tab}`);
        await expect(page.getByRole('tabpanel')).toBeVisible();
        await noPageHScroll(page, `${vp.name}/${tab}`);
      }
      await axeClean(page, `${vp.name}/home`);

      await page.goto(`/lessons/${SEED.freeN5}?level=N5&tab=curriculum`);
      const dlg = page.getByRole('dialog');
      await expect(dlg.getByRole('heading', { name: /Từ vựng/ })).toBeVisible();
      const box = await dlg.boundingBox();
      expect(box!.height, 'modal không cao hơn khung nhìn').toBeLessThanOrEqual(vp.height);
      expect(box!.width).toBeLessThanOrEqual(vp.width);
      expect(await page.evaluate(() => getComputedStyle(document.body).overflow), 'nền bị khóa cuộn khi mở modal').toBe('hidden');
      await noPageHScroll(page, `${vp.name}/modal`);

      await page.goto('/pricing?level=N5&tab=curriculum');
      await expect(page.getByRole('dialog', { name: /Nâng cấp/ })).toBeVisible();
      await noPageHScroll(page, `${vp.name}/pricing`);
      const pb = await page.getByRole('dialog').boundingBox();
      expect(pb!.height).toBeLessThanOrEqual(vp.height);
    });

    test('admin: bảng cuộn ngang TRONG vùng riêng (trang không cuộn ngang), form modal cuộn được', async ({ page }) => {
      await loginViaApi(page.request, ADMIN.email, ADMIN.password);
      await page.goto('/admin/lessons');
      await expect(page.getByRole('table')).toBeVisible();
      await noPageHScroll(page, `${vp.name}/admin-table`);
      await axeClean(page, `${vp.name}/admin-table`);
      await page.goto('/admin/lessons/new');
      const dlg = page.getByRole('dialog');
      await expect(dlg).toBeVisible();
      expect((await dlg.boundingBox())!.height).toBeLessThanOrEqual(vp.height);
      await noPageHScroll(page, `${vp.name}/admin-form`);
    });
  });
}

test.describe('prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('lật thẻ/transition/animation bị tắt (≈ 0 ms)', async ({ page }) => {
    await registerViaApi(page.request, 'motion');
    await openHome(page, 'level=N5&tab=flashcards');
    const flip = page.locator('button[aria-pressed]').filter({ has: page.locator('.backface-hidden') }).first();
    await expect(flip).toBeVisible();
    const ms = await flip.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000);
    expect(ms, 'transition của thẻ lật').toBeLessThan(1);
    const skeleton = await page.evaluate(() => {
      const d = document.createElement('div'); d.className = 'skeleton'; document.body.appendChild(d);
      const v = parseFloat(getComputedStyle(d).animationDuration) * 1000; d.remove(); return v;
    });
    expect(skeleton, 'animation skeleton').toBeLessThan(1);
  });

  test('không giảm chuyển động khi người dùng không yêu cầu (đối chứng)', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await registerViaApi(page.request, 'motion2');
    await openHome(page, 'level=N5&tab=flashcards');
    const flip = page.locator('button[aria-pressed]').filter({ has: page.locator('.backface-hidden') }).first();
    expect(await flip.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000)).toBeGreaterThan(100);
    await ctx.close();
  });
});

test.describe('bàn phím', () => {
  test('modal: focus vào trong, Tab bị bẫy, Esc đóng và trả focus về nút mở', async ({ page }) => {
    await registerViaApi(page.request, 'kbd');
    await openHome(page, 'level=N5&tab=curriculum');
    const opener = page.getByRole('button', { name: /Vào học/ }).first();
    await opener.focus();
    await opener.press('Enter');
    const dlg = page.getByRole('dialog');
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), `Tab #${i + 1} ra khỏi modal`).toBe(true);
    }
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.textContent ?? '')).toContain('Vào học');
  });

  test('tablist: ←/→/Home/End chuyển tab và focus (roving tabindex)', async ({ page }) => {
    await registerViaApi(page.request, 'kbd2');
    await openHome(page, 'level=N5&tab=curriculum');
    const tabs = page.getByRole('tablist', { name: 'Khu vực học' }).getByRole('tab');
    await expect(tabs.nth(0)).toHaveAttribute('tabindex', '0');
    await expect(tabs.nth(1)).toHaveAttribute('tabindex', '-1');
    await tabs.nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(tabs.nth(2)).toBeFocused();
    await page.keyboard.press('ArrowRight');                                    // vòng về đầu
    await expect(tabs.nth(0)).toBeFocused();
    await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-curriculum');
    const levels = page.getByRole('tablist', { name: 'Chọn cấp độ JLPT' }).getByRole('tab');
    await levels.nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(levels.nth(1)).toBeFocused();
    await expect(levels.nth(1)).toHaveAttribute('aria-selected', 'true');
  });

  test('ngôn ngữ trang vi; nội dung tiếng Nhật có lang=ja; heading/landmark hợp lệ; toast là vùng aria-live', async ({ page }) => {
    await registerViaApi(page.request, 'lang');
    await openHome(page);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('vi');
    await expect(page.locator('[lang="ja"]').first()).toBeVisible();
    expect(await page.locator('main').count()).toBe(1);
    expect(await page.locator('header, [role="banner"]').count()).toBe(1);
    await expect(page.getByRole('navigation', { name: 'Tài khoản' })).toBeVisible();
    expect(await page.locator('h1').count()).toBe(1);
    const levels = await page.$$eval('h1,h2,h3,h4', (hs) => hs.map((h) => Number(h.tagName[1])));
    for (let i = 1; i < levels.length; i++) expect(levels[i]! - levels[i - 1]!, `nhảy cấp heading ${levels.join(',')}`).toBeLessThanOrEqual(1);
    await expect(page.locator('[role="status"][aria-live="polite"]')).toHaveCount(1);
    // focus ring nhìn thấy
    await page.getByRole('tab', { name: /Flashcard/ }).focus();
    const outline = await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return `${s.outlineStyle} ${s.outlineWidth}`; });
    expect(outline).toMatch(/solid 2px/);
  });
});
