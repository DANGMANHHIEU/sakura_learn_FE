import { File as NodeFile } from 'node:buffer';
import { http, passthrough } from 'msw';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/admin';
import { api } from '@/api/client';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/stores/useAuthStore';
import type { AdminLesson, AuthResponse, LessonSummary } from '@/types/curriculum';
import type { LessonInput } from '@/types/admin';

/**
 * Admin CMS ↔ backend THẬT (Bước 6). Mặc định BỎ QUA; bật bằng:
 *   REAL_BE=1 pnpm test src/test/real-backend-admin.test.ts   (backend ở http://localhost:8080, profile dev, admin@sakura.vn / admin12345)
 * Tự dọn: xóa mềm mọi bài do test tạo, khôi phục thứ tự N2. Không thay thế kiểm thử bằng trình duyệt thật.
 */
const BASE = process.env.REAL_BE_URL ?? 'http://localhost:8080';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const login = async (email: string, password: string) => {
  const r = await api.post<AuthResponse>('/auth/login', { email, password }, { auth: false });
  useAuthStore.getState().setSession(r.accessToken);
};

describe.runIf(process.env.REAL_BE)('Admin CMS: FE apiClient ↔ backend thật', () => {
  beforeAll(async () => {
    vi.stubEnv('VITE_API_BASE_URL', BASE);
    server.use(http.all(`${BASE}/*`, () => passthrough()));
    // FormData/File của jsdom không serialize được qua fetch của Node ⇒ dùng của Node (trình duyệt thật không có vấn đề này)
    vi.stubGlobal('FormData', (await new Response(new URLSearchParams({ a: 'b' })).formData()).constructor);
  });
  afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('tạo (nháp) → PUT giữ id dòng con → 409 → publish → học viên thấy → reorder → export → import → xóa mềm; student ⇒ 403', async () => {
    // ---- quyền
    await login('student@sakura.vn', 'password123');
    for (const p of ['/admin/stats', '/admin/skills', '/admin/lessons']) await expect(api.get(p)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    useAuthStore.setState({ accessToken: null, status: 'anonymous' });
    await expect(api.get('/admin/stats')).rejects.toMatchObject({ status: 401 });

    await login('admin@sakura.vn', 'admin12345');
    const stats = await adminApi.stats();
    expect(stats.totalLessons).toBe(stats.published + stats.drafts);
    const skills = await adminApi.skills();
    expect(skills.length).toBeGreaterThan(0);
    const page = await adminApi.list({ size: 5 });
    expect(page.content[0]).toMatchObject({ id: expect.any(String), quizCount: expect.any(Number), version: expect.any(Number) });
    expect(page.content[0]).not.toHaveProperty('vocab');

    const tag = `FE-REAL-${Date.now()}`;
    const created: string[] = [];
    const n2Before = (await adminApi.list({ level: 'N2', size: 100 })).content.map((r) => r.id);
    try {
      // ---- tạo bài nháp: id dòng con do FE sinh
      const v1 = crypto.randomUUID();
      const v2 = crypto.randomUUID();
      const input: LessonInput = {
        level: 'N2', skillId: skills[0]!.id, title: `${tag} bài`, description: 'mô tả', durationMinutes: 20, accessTier: 'free', status: 'draft',
        vocab: [{ id: v1, kanji: '語一', furigana: 'ごいち', meaning: 'một', tip: 'mẹo một', romaji: 'goichi', hanViet: 'NGỮ' }, { id: v2, kanji: '語二', furigana: 'ごに', meaning: 'hai', tip: 'mẹo hai' }],
        grammars: [{ pattern: '～てから', structure: 'V-て + から', meaning: 'sau khi', nuance: 'sắc thái' }],
        quizzes: [{ question: 'Câu?', hint: 'gợi ý', options: ['a', 'b', 'c', 'd'], correctIndex: 2, explanation: 'giải thích' }],
      };
      const lesson = await adminApi.create(input);
      created.push(lesson.id);
      expect(lesson).toMatchObject({ version: 0, status: 'draft', level: 'N2' });
      expect(lesson.vocab.map((v) => v.id)).toEqual([v1, v2]);
      expect(lesson.quizzes[0]).toMatchObject({ correctIndex: 2, explanation: 'giải thích' });
      const quizId = lesson.quizzes[0]!.id;

      // lỗi 422 có fieldErrors theo đường dẫn JSON
      const bad = await adminApi.create({ ...input, title: ' ', vocab: [{ kanji: '', furigana: 'x', meaning: 'y' }], quizzes: [{ question: 'q', options: ['a', 'b', 'c'], correctIndex: 5 }] }).catch((e: { code: string; fieldErrors: { field: string }[] }) => e);
      expect(bad).toMatchObject({ code: 'VALIDATION_FAILED' });
      expect((bad as { fieldErrors: { field: string }[] }).fieldErrors.map((f) => f.field)).toEqual(expect.arrayContaining(['title', 'vocab[0].kanji', 'quizzes[0].options', 'quizzes[0].correctIndex']));

      // ---- PUT: đảo thứ tự + sửa chữ + thêm từ mới; giữ id cũ và tip/romaji
      const v3 = crypto.randomUUID();
      const d = await adminApi.get(lesson.id);
      const second = d.vocab[1]!; const first = d.vocab[0]!;
      const put = await adminApi.update(lesson.id, {
        ...input, version: d.version, title: `${tag} đã sửa`,
        vocab: [{ ...second, meaning: 'hai (sửa)' }, first, { id: v3, kanji: '語三', furigana: 'ごさん', meaning: 'ba' }],
        quizzes: [{ ...d.quizzes[0]! }],
      });
      expect(put.version).toBe(1);
      expect(put.vocab.map((v) => v.id)).toEqual([v2, v1, v3]);
      expect(put.vocab[1]).toMatchObject({ tip: 'mẹo một', romaji: 'goichi', hanViet: 'NGỮ' });
      expect(put.quizzes[0]!.id).toBe(quizId);

      // ---- 409 khi hai PUT cùng version
      await expect(adminApi.update(lesson.id, { ...input, version: 0 })).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' });
      await expect(adminApi.update(lesson.id, { ...input, version: undefined })).rejects.toMatchObject({ status: 422 });
      // bài khác sửa dòng con của bài này ⇒ 422
      const other = (await adminApi.list({ level: 'N5', size: 1 })).content[0]!;
      const otherDetail = await adminApi.get(other.id);
      await expect(adminApi.update(lesson.id, { ...input, version: 1, vocab: [{ ...otherDetail.vocab[0]! }] })).rejects.toMatchObject({ status: 422 });

      // ---- PATCH: xuất bản thiếu nội dung ⇒ 422; đủ ⇒ OK
      const empty = await adminApi.create({ ...input, title: `${tag} rỗng`, vocab: [], grammars: [], quizzes: [] });
      created.push(empty.id);
      await expect(adminApi.patch(empty.id, { status: 'published' })).rejects.toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });
      await expect(api.patch(`/admin/lessons/${lesson.id}`, { status: 'draft', accessTier: 'pro' })).rejects.toMatchObject({ status: 422 });
      const pub = await adminApi.patch(lesson.id, { status: 'published' });
      expect(pub).toMatchObject({ status: 'published', version: 2 });

      // ---- học viên thấy sau ≤ ~40 s (cache BFF 10 s)
      const email = `fe.admin.${Date.now()}@example.com`;
      const studentTok = (await api.post<AuthResponse>('/auth/register', { email, password: 'Secret#123', confirmPassword: 'Secret#123', fullName: 'FE Admin Real' }, { auth: false })).accessToken;
      useAuthStore.getState().setSession(studentTok);
      let seen = false;
      for (let i = 0; i < 40 && !seen; i++) {
        seen = (await api.get<LessonSummary[]>('/levels/N2/lessons')).some((l) => l.id === lesson.id);
        if (!seen) await sleep(1000);
      }
      expect(seen).toBe(true);
      expect(JSON.stringify(await api.get(`/lessons/${lesson.id}`))).not.toMatch(/correctIndex/);
      await login('admin@sakura.vn', 'admin12345');

      // ---- reorder: đủ tập ⇒ 204; thiếu ⇒ 422; khôi phục ở cuối
      const ids = (await adminApi.list({ level: 'N2', size: 100 })).content.map((r) => r.id);
      expect(ids).toContain(lesson.id);
      await expect(adminApi.reorder('N2', ids.slice(1))).rejects.toMatchObject({ status: 422 });
      await adminApi.reorder('N2', [...ids].reverse());
      expect((await adminApi.list({ level: 'N2', size: 100 })).content.map((r) => r.id)).toEqual([...ids].reverse());

      // ---- export: có id dòng con, tên tệp
      const exp = await adminApi.exportJson();
      expect(exp.filename).toMatch(/^sakuralearn_curriculum_\d{4}-\d{2}-\d{2}\.json$/);
      const exported = JSON.parse(await exp.blob.text()) as { schemaVersion: number; lessons: AdminLesson[] };
      expect(exported.schemaVersion).toBe(1);
      const mine = exported.lessons.find((l) => l.id === lesson.id)!;
      expect(mine.vocab.map((v) => v.id)).toEqual([v2, v1, v3]);

      // ---- import: dryRun (lỗi theo path, không ghi) → áp dụng có lỗi 422 → áp dụng hợp lệ
      const asFile = (o: unknown) => new NodeFile([JSON.stringify(o)], 'c.json', { type: 'application/json' }) as unknown as File;
      const upd = { ...mine, title: `${tag} nhập-sửa`, skill: { name: mine.skill.name } };
      const newOne = { level: 'N2', skill: { name: mine.skill.name }, title: `${tag} nhập-mới`, description: 'd', durationMinutes: 5, accessTier: 'free', status: 'draft',
        vocab: [{ kanji: '新', furigana: 'しん', meaning: 'mới' }], grammars: [], quizzes: [] };
      const countBefore = (await adminApi.stats()).totalLessons;
      const badFile = { lessons: [upd, { ...newOne, level: 'N9', title: '' }] };
      const dryBad = await adminApi.importJson(asFile(badFile), 'merge', true);
      expect(dryBad.errors.map((e) => e.path)).toEqual(expect.arrayContaining(['lessons[1].level', 'lessons[1].title']));
      await expect(adminApi.importJson(asFile(badFile), 'merge', false)).rejects.toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });
      expect((await adminApi.stats()).totalLessons).toBe(countBefore);
      expect((await adminApi.get(lesson.id)).title).toBe(`${tag} đã sửa`);

      const good = { lessons: [upd, newOne] };
      const dry = await adminApi.importJson(asFile(good), 'merge', true);
      expect(dry).toMatchObject({ toCreate: 1, toUpdate: 1, toSoftDelete: 0, errors: [] });
      expect((await adminApi.stats()).totalLessons).toBe(countBefore);                       // dryRun không ghi
      const applied = await adminApi.importJson(asFile(good), 'merge', false);
      expect(applied).toMatchObject({ toCreate: 1, toUpdate: 1, errors: [] });
      const after = await adminApi.get(lesson.id);
      expect(after.title).toBe(`${tag} nhập-sửa`);
      expect(after.vocab.map((v) => v.id)).toEqual([v2, v1, v3]);                           // import giữ id dòng con
      const imported = (await adminApi.list({ q: `${tag} nhập-mới`, size: 10 })).content[0]!;
      created.push(imported.id);
      expect((await adminApi.stats()).totalLessons).toBe(countBefore + 1);
    } finally {
      // ---- xóa mềm + khôi phục thứ tự
      for (const id of created) await adminApi.remove(id).catch(() => undefined);
      const left = (await adminApi.list({ level: 'N2', size: 100 })).content.map((r) => r.id);
      const ordered = n2Before.filter((id) => left.includes(id));
      if (ordered.length === left.length) await adminApi.reorder('N2', ordered).catch(() => undefined);
    }
    for (const id of created) await expect(adminApi.get(id)).rejects.toMatchObject({ status: 404 });
  }, 120_000);
});
