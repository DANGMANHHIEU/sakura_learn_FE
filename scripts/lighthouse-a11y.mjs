// Lighthouse (accessibility) trên các trang chính, với BE thật + Vite dev server đang chạy (pnpm dev, BE :8080 profile dev).
// Dùng chrome của Playwright qua --remote-debugging-port để GIỮ phiên đăng nhập (cookie refresh) giữa các trang.
//   PLAYWRIGHT_BROWSERS_PATH=~/tools/pw-browsers node scripts/lighthouse-a11y.mjs
import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const PORT = 9333;
const dir = mkdtempSync(join(tmpdir(), 'lh-'));
// Tự chạy Chromium (của Playwright) với cổng gỡ lỗi + profile cố định; Playwright chỉ KẾT NỐI qua CDP để đăng nhập (cookie dùng chung với các tab Lighthouse mở).
// (launchPersistentContext của Playwright dùng pipe nên Lighthouse không nối vào được.)
const chrome = spawn(chromium.executablePath(), ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch { /* chưa lên */ } await new Promise((s) => setTimeout(s, 200)); }
/** Kết nối Playwright → làm việc → NGẮT KẾT NỐI (Chrome vẫn chạy, cookie còn trong profile) trước khi Lighthouse nối vào cùng cổng. */
async function withPw(fn) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
  try {
    const ctx = browser.contexts()[0];
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await fn(page);
  } finally { await browser.close(); }
}
async function post(page, path, data) {
  for (let i = 0; i < 6; i++) {
    const r = await page.request.post(BASE + path, { data });
    if (r.status() !== 429) return r;
    await new Promise((s) => setTimeout(s, 15_000));
  }
  throw new Error('429 kéo dài');
}
const email = `lh.${Date.now().toString(36)}@example.com`;
const pages = [];
const run = (name, path) => {
  const out = join(dir, `${name}.json`);
  const r = spawnSync('pnpm', ['exec', 'lighthouse', BASE + path, `--port=${PORT}`, '--only-categories=accessibility', '--output=json', `--output-path=${out}`,
    '--disable-storage-reset', '--quiet'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) throw new Error(`lighthouse lỗi ở ${name}`);
  const j = JSON.parse(readFileSync(out, 'utf8'));
  const failed = Object.values(j.audits).filter((a) => a.score === 0 && a.scoreDisplayMode === 'binary').map((a) => a.id);
  pages.push({ name, path, score: Math.round(j.categories.accessibility.score * 100), failed, finalUrl: j.finalDisplayedUrl });
  console.log(`[lighthouse] ${name}: ${pages.at(-1).score} ${failed.join(',')} → ${j.finalDisplayedUrl}`);
};

// LƯU Ý: BE kiểm Origin của /auth/refresh (CSRF) — chỉ cho phép http://localhost:5173 ở dev ⇒ phục vụ BẢN BUILD ở cổng 5173:
//   pnpm build && pnpm exec vite preview --port 5173 --strictPort   (tắt `pnpm dev` trước)
// ẩn danh
run('login', '/login');
run('register', '/register');
// học viên (đăng ký mới ⇒ cookie nằm trong profile của chrome này)
await withPw(async (page) => { await post(page, '/api/v1/auth/register', { email, password: 'Secret#12345', fullName: 'Lighthouse' }); await page.goto(BASE + '/'); await page.waitForSelector('h1'); });
run('home-curriculum', '/?level=N5&tab=curriculum');
run('home-flashcards', '/?level=N5&tab=flashcards');
run('home-grammar', '/?level=N5&tab=grammar&lesson=00000000-0000-4000-8000-000000000101');
run('modal-lesson', '/lessons/00000000-0000-4000-8000-000000000101?level=N5&tab=curriculum');
run('modal-pricing', '/pricing?level=N5&tab=curriculum');
// admin
await withPw(async (page) => { await post(page, '/api/v1/auth/login', { email: 'admin@sakura.vn', password: 'admin12345' }); await page.goto(BASE + '/admin/lessons'); await page.waitForSelector('table'); });
run('admin-table', '/admin/lessons');
run('admin-form', '/admin/lessons/new');

chrome.kill();
console.table(pages.map(({ name, score, failed, finalUrl }) => ({ trang: name, 'a11y (0-100)': score, 'audit trượt': failed.join(',') || '—', 'URL cuối': finalUrl.replace(BASE, '') })));
const bad = pages.filter((p) => p.score < 95 || !p.finalUrl.includes(p.path.split('?')[0]));
if (bad.length) { console.error('KHÔNG ĐẠT (<95 hoặc bị chuyển hướng):', bad.map((b) => `${b.name}=${b.score}`).join(', ')); process.exit(1); }
console.log('Tất cả ≥ 95');
