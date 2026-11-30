import { File as NodeFile } from 'node:buffer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/admin';
import { api } from '@/api/client';
import type { AdminLesson } from '@/types/curriculum';
import type { AdminLessonRow, AdminPage, ImportReport, LessonInput } from '@/types/admin';
import { ADMIN_ID, signInAs, STUDENT_ID } from '@/test/utils';
import { uuid } from './seed';

const N5_FREE = uuid(101);
const N5_PRO = uuid(102);
const N3_FREE = uuid(104);

const body = (l: AdminLesson, over: Partial<LessonInput> = {}): LessonInput => ({
  level: l.level, skillId: l.skill.id, title: l.title, description: l.description, durationMinutes: l.durationMinutes, accessTier: l.accessTier, status: l.status,
  version: l.version, vocab: l.vocab, grammars: l.grammars, quizzes: l.quizzes, ...over,
});

const fresh = <T extends { id?: string }>(xs: T[]) => xs.map(({ id: _id, ...rest }) => rest);

describe('MSW Admin CMS bám hợp đồng BE thật (Bước 6)', () => {
  beforeEach(() => signInAs(ADMIN_ID));

  it('quyền: student ⇒ 403 FORBIDDEN ở mọi route admin', async () => {
    signInAs(STUDENT_ID);
    for (const p of ['/admin/stats', '/admin/skills', '/admin/lessons', `/admin/lessons/${N5_FREE}`]) await expect(api.get(p)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    await expect(api.delete(`/admin/lessons/${N5_FREE}`)).rejects.toMatchObject({ status: 403 });
  });

  it('danh sách: AdminLessonRow KHÔNG chứa dòng con; có quizCount, firstGrammar; lọc/tìm/phân trang ở BE', async () => {
    const page = await adminApi.list({ level: 'N5' });
    expect(page).toMatchObject({ page: 0, size: 20, totalElements: 2 });
    const row = page.content[0] as AdminLessonRow & Record<string, unknown>;
    expect(row).toMatchObject({ id: N5_FREE, vocabCount: 2, grammarCount: 2, quizCount: 1, status: 'published', version: 0 });
    expect(row.firstGrammar).toEqual(expect.any(String));
    expect(row).not.toHaveProperty('vocab');
    expect(row).not.toHaveProperty('quizzes');
    expect((await adminApi.list({ q: 'dong tu' })).content.length).toBeGreaterThan(0);          // không phân biệt dấu
    expect((await adminApi.list({ size: 3, page: 1 })).content).toHaveLength(3);
    await expect(api.get('/admin/lessons?level=N9')).rejects.toMatchObject({ status: 422 });
    expect((await api.get<AdminPage<AdminLessonRow>>('/admin/lessons?status=draft')).totalElements).toBe(0);
  });

  it('PUT: kiểm đầu vào gom lỗi theo đường dẫn JSON; version lệch ⇒ 409; id dòng con bài khác ⇒ 422', async () => {
    const l = await adminApi.get(N3_FREE);
    const err = (await adminApi.update(N3_FREE, body(l, { title: ' ', durationMinutes: 0, vocab: [{ kanji: '', furigana: 'x', meaning: 'y' }], quizzes: [{ question: 'q', options: ['a', 'b', 'c'], correctIndex: 5 }] })).catch((e: { fieldErrors: { field: string }[] }) => e)) as { fieldErrors: { field: string }[] };
    expect(err.fieldErrors.map((f) => f.field)).toEqual(expect.arrayContaining(['title', 'durationMinutes', 'vocab[0].kanji', 'quizzes[0].options', 'quizzes[0].correctIndex']));
    await expect(adminApi.update(N3_FREE, body(l, { version: 99 }))).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' });
    const other = await adminApi.get(N5_FREE);
    await expect(adminApi.update(N3_FREE, body(l, { vocab: [{ ...other.vocab[0]! }] }))).rejects.toMatchObject({ status: 422 });
    const ok = await adminApi.update(N3_FREE, body(l, { title: 'Mới' }));
    expect(ok).toMatchObject({ title: 'Mới', version: 1 });
    expect(ok.vocab.map((v) => v.id)).toEqual(l.vocab.map((v) => v.id));                     // giữ id dòng con
  });

  it('PUT đối chiếu theo id: đảo thứ tự giữ id, id mới ⇒ thêm, vắng mặt ⇒ xóa; xuất bản cần đủ nội dung', async () => {
    const l = await adminApi.get(N3_FREE);
    const [a, b] = l.vocab;
    const out = await adminApi.update(N3_FREE, body(l, { vocab: [b!, a!, { id: uuid(9999), kanji: '新', furigana: 'しん', meaning: 'mới' }], grammars: [] , status: 'draft' }));
    expect(out.vocab.map((v) => [v.id, v.position])).toEqual([[b!.id, 0], [a!.id, 1], [uuid(9999), 2]]);
    expect(out.grammars).toHaveLength(0);
    const draft = await adminApi.get(N3_FREE);
    const pubErr = await adminApi.update(N3_FREE, body(draft, { status: 'published' })).catch((e: { fieldErrors: { field: string }[] }) => e) as { fieldErrors: { field: string }[] };
    expect(pubErr.fieldErrors.map((f) => f.field)).toEqual(['grammars']);
    await expect(adminApi.patch(N3_FREE, { status: 'published' })).rejects.toMatchObject({ status: 422 });
  });

  it('POST tạo bài (201, version 0, vào CUỐI lộ trình); PATCH đúng một trường; xóa mềm ⇒ 404 sau đó', async () => {
    const l = await adminApi.get(N5_FREE);
    const created = await adminApi.create({ ...body(l), version: undefined, title: 'Bài mới', vocab: [{ kanji: '語', furigana: 'ご', meaning: 'từ' }], grammars: fresh(l.grammars) as LessonInput['grammars'], quizzes: fresh(l.quizzes) as LessonInput['quizzes'] });
    expect(created).toMatchObject({ version: 0, sortOrder: 3, title: 'Bài mới' });
    await expect(api.patch(`/admin/lessons/${created.id}`, { status: 'draft', accessTier: 'pro' })).rejects.toMatchObject({ status: 422 });
    await expect(api.patch(`/admin/lessons/${created.id}`, { accessTier: 'PRO!!' })).rejects.toMatchObject({ status: 422 });
    expect(await adminApi.patch(created.id, { accessTier: 'pro' })).toMatchObject({ accessTier: 'pro', version: 1 });
    await adminApi.remove(created.id);
    await expect(adminApi.get(created.id)).rejects.toMatchObject({ status: 404 });
  });

  it('reorder: phải ĐỦ và đúng tập bài của cấp; thiếu/trùng/cấp sai ⇒ 422', async () => {
    await expect(adminApi.reorder('N5', [N5_FREE])).rejects.toMatchObject({ status: 422 });
    await expect(adminApi.reorder('N5', [N5_FREE, N5_FREE])).rejects.toMatchObject({ status: 422 });
    await expect(adminApi.reorder('N5', [N5_FREE, N3_FREE])).rejects.toMatchObject({ status: 422 });
    await adminApi.reorder('N5', [N5_PRO, N5_FREE]);
    expect((await adminApi.list({ level: 'N5' })).content.map((r) => r.id)).toEqual([N5_PRO, N5_FREE]);
  });

  it('skills: get-or-create không phân biệt hoa/thường; rỗng ⇒ 422', async () => {
    const a = await adminApi.createSkill('Kỹ năng X');
    expect((await adminApi.createSkill('kỹ năng x')).id).toBe(a.id);
    await expect(adminApi.createSkill('  ')).rejects.toMatchObject({ status: 422 });
    expect((await adminApi.skills()).some((s) => s.id === a.id)).toBe(true);
  });

  it('export: tải blob có Bearer, tên tệp từ Content-Disposition, có id dòng con', async () => {
    const { blob, filename } = await adminApi.exportJson();
    expect(filename).toMatch(/^sakuralearn_curriculum_\d{4}-\d{2}-\d{2}\.json$/);
    const j = JSON.parse(await blob.text()) as { schemaVersion: number; lessons: AdminLesson[] };
    expect(j.schemaVersion).toBe(1);
    expect(j.lessons).toHaveLength(7);
    expect(j.lessons[0]!.vocab[0]!.id).toEqual(expect.any(String));
  });

  describe('import multipart thật (FormData/File của Node, không phải của jsdom)', () => {
    beforeEach(async () => {
      const NodeFormData = (await new Response(new URLSearchParams({ a: 'b' })).formData()).constructor as typeof FormData;
      vi.stubGlobal('FormData', NodeFormData);
    });
    const file = (o: unknown) => new NodeFile([JSON.stringify(o)], 'c.json', { type: 'application/json' }) as unknown as File;

    it('dryRun luôn 200 với báo cáo + lỗi theo path và KHÔNG ghi; áp dụng có lỗi ⇒ 422 không ghi gì; hợp lệ ⇒ 200', async () => {
      const l = await adminApi.get(N5_FREE);
      const good = { ...l, skill: { name: l.skill.name }, id: undefined, title: 'Từ tệp nhập', vocab: fresh(l.vocab), grammars: fresh(l.grammars), quizzes: fresh(l.quizzes) };
      const bad = { ...good, level: 'N9', title: '' };
      const dry = await adminApi.importJson(file({ lessons: [good, bad] }), 'merge', true);
      expect(dry).toMatchObject({ toCreate: 2, toUpdate: 0, toSoftDelete: 0 });
      expect(dry.errors.map((e) => e.path)).toEqual(expect.arrayContaining(['lessons[1].level', 'lessons[1].title']));
      await expect(adminApi.importJson(file({ lessons: [good, bad] }), 'merge', false)).rejects.toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });
      expect((await adminApi.list({ size: 100 })).totalElements).toBe(7);

      const replaceDry = await adminApi.importJson(file({ lessons: [{ ...l, skill: { name: l.skill.name } }] }), 'replace', true) as ImportReport;
      expect(replaceDry).toMatchObject({ toCreate: 0, toUpdate: 1, toSoftDelete: 6, errors: [] });
      const applied = await adminApi.importJson(file({ lessons: [good, { ...good, title: 'Hai', id: undefined }] }), 'merge', false);
      expect(applied).toMatchObject({ toCreate: 2, errors: [] });
      expect((await adminApi.list({ size: 100 })).totalElements).toBe(9);
    });

    it('tệp không phải JSON / sai mode ⇒ 422', async () => {
      const junk = new NodeFile(['không phải json'], 'x.json') as unknown as File;
      await expect(adminApi.importJson(junk, 'merge', true)).rejects.toMatchObject({ status: 422 });
      await expect(api.upload('/admin/lessons/import?mode=xoa-het&dryRun=true', (() => { const f = new FormData(); f.append('file', file({ lessons: [] })); return f; })())).rejects.toMatchObject({ status: 422 });
    });
  });
});
