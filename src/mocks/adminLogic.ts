// Logic Admin CMS của "server" giả — bám hợp đồng BE thật (BE.md §4.5–4.9): kiểm đầu vào gom lỗi theo đường dẫn JSON,
// đối chiếu dòng con theo id, xuất bản cần ≥1 vocab/grammar/quiz, nhập JSON dryRun/merge/replace.
import type { AdminLesson, JlptLevel, Skill } from '@/types/curriculum';
import type { AdminLessonRow, ImportError, ImportMode, ImportReport, LessonInput } from '@/types/admin';
import type { MockDb } from './db';

export interface FieldErr {
  field: string;
  message: string;
}
type Loose = Record<string, unknown>;
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const TIER = /^[a-z][a-z0-9_]{1,29}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.normalize('NFC').trim() : '');
const opt = (v: unknown) => str(v) || undefined;

export function publishErrors(v: number, g: number, q: number, p = ''): FieldErr[] {
  const e: FieldErr[] = [];
  if (v < 1) e.push({ field: `${p}vocab`, message: 'Cần ít nhất 1 từ vựng để xuất bản' });
  if (g < 1) e.push({ field: `${p}grammars`, message: 'Cần ít nhất 1 mẫu ngữ pháp để xuất bản' });
  if (q < 1) e.push({ field: `${p}quizzes`, message: 'Cần ít nhất 1 câu hỏi để xuất bản' });
  return e;
}

/** Cùng bộ ràng buộc cho POST/PUT và nhập JSON (BE.md §4.9). */
export function validateLessonInput(b: Loose, p = ''): FieldErr[] {
  const e: FieldErr[] = [];
  const title = str(b.title);
  if (!title || title.length > 255) e.push({ field: `${p}title`, message: 'Tiêu đề 1–255 ký tự' });
  if (!str(b.description)) e.push({ field: `${p}description`, message: 'Mô tả không được rỗng' });
  const d = b.durationMinutes;
  if (typeof d !== 'number' || d < 1 || d > 600) e.push({ field: `${p}durationMinutes`, message: 'Thời lượng 1–600 phút' });
  if (!LEVELS.includes(String(b.level))) e.push({ field: `${p}level`, message: 'Cấp độ phải là N5…N1' });
  const tier = (b.accessTier as string | undefined) ?? 'free';
  if (tier !== 'free' && !TIER.test(tier)) e.push({ field: `${p}accessTier`, message: 'Gói phải là free hoặc một mã quyền hợp lệ' });
  const status = b.status as string | undefined;
  if (status !== undefined && status !== 'draft' && status !== 'published') e.push({ field: `${p}status`, message: 'Trạng thái phải là draft hoặc published' });
  const skill = b.skill as Loose | undefined;
  if (!b.skillId && !(skill && (skill.id || str(skill.name)))) e.push({ field: `${p}skill`, message: 'Cần chọn kỹ năng' });
  const vocab = (b.vocab as Loose[] | undefined) ?? [];
  const grammars = (b.grammars as Loose[] | undefined) ?? [];
  const quizzes = (b.quizzes as Loose[] | undefined) ?? [];
  const seen = new Set<string>();
  const dup = (id: unknown, f: string) => { if (typeof id === 'string') { if (seen.has(id)) e.push({ field: f, message: 'Trùng id dòng con' }); seen.add(id); } };
  vocab.forEach((v, i) => {
    const q = `${p}vocab[${i}].`;
    dup(v.id, q + 'id');
    if (!str(v.kanji)) e.push({ field: q + 'kanji', message: 'Không được rỗng' });
    else if (str(v.kanji).length > 100) e.push({ field: q + 'kanji', message: 'Tối đa 100 ký tự' });
    if (!str(v.furigana)) e.push({ field: q + 'furigana', message: 'Không được rỗng' });
    if (!str(v.meaning)) e.push({ field: q + 'meaning', message: 'Nghĩa không được rỗng' });
  });
  grammars.forEach((g, i) => {
    const q = `${p}grammars[${i}].`;
    dup(g.id, q + 'id');
    if (!str(g.pattern)) e.push({ field: q + 'pattern', message: 'Không được rỗng' });
    if (!str(g.structure)) e.push({ field: q + 'structure', message: 'Không được rỗng' });
    if (!str(g.meaning)) e.push({ field: q + 'meaning', message: 'Ý nghĩa không được rỗng' });
  });
  quizzes.forEach((z, i) => {
    const q = `${p}quizzes[${i}].`;
    dup(z.id, q + 'id');
    if (!str(z.question)) e.push({ field: q + 'question', message: 'Câu hỏi không được rỗng' });
    const o = z.options as unknown[] | undefined;
    if (!Array.isArray(o) || o.length !== 4) e.push({ field: q + 'options', message: 'Phải có đúng 4 đáp án' });
    else o.forEach((x, k) => { if (!str(x)) e.push({ field: `${q}options[${k}]`, message: 'Đáp án không được rỗng' }); });
    const ci = z.correctIndex;
    if (typeof ci !== 'number' || ci < 0 || ci > 3) e.push({ field: q + 'correctIndex', message: 'Đáp án đúng 0–3' });
  });
  if (status === 'published') e.push(...publishErrors(vocab.length, grammars.length, quizzes.length, p));
  return e;
}

export function toRow(l: AdminLesson): AdminLessonRow {
  return {
    id: l.id, level: l.level, title: l.title, description: l.description, skill: l.skill, durationMinutes: l.durationMinutes,
    accessTier: l.accessTier, status: l.status, sortOrder: l.sortOrder, vocabCount: l.vocab.length, grammarCount: l.grammars.length,
    quizCount: l.quizzes.length, firstGrammar: l.grammars[0]?.pattern ?? null, version: l.version, updatedAt: l.updatedAt,
  };
}

export const unaccent = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Id dòng con thuộc BÀI KHÁC ⇒ lỗi (chặn "chiếm" ID bài khác). */
export function foreignChildIds(db: MockDb, b: Loose, lessonId: string | null, p = ''): FieldErr[] {
  const e: FieldErr[] = [];
  const owners = (field: 'vocab' | 'grammars' | 'quizzes') => {
    const ids = ((b[field] as Loose[] | undefined) ?? []).map((x) => x.id).filter((x): x is string => typeof x === 'string');
    for (const id of ids) {
      const other = db.lessons.find((l) => l.id !== lessonId && (l[field] as { id: string }[]).some((c) => c.id === id));
      if (other) e.push({ field: `${p}${field}`, message: `id ${id} thuộc bài học khác` });
    }
  };
  owners('vocab'); owners('grammars'); owners('quizzes');
  return e;
}

function resolveSkill(db: MockDb, b: Loose): Skill {
  const s = b.skill as Loose | undefined;
  const id = (b.skillId as string | undefined) ?? (s?.id as string | undefined);
  if (id) return db.skills.find((x) => x.id === id) ?? db.skills[0]!;
  const name = str(s?.name);
  let k = db.skills.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!k) { k = { id: db.nextId(), name }; db.skills.push(k); }
  return k;
}

/** Đối chiếu dòng con theo id: id cũ ⇒ cập nhật, id mới/không id ⇒ thêm, vắng mặt ⇒ xóa; position = vị trí trong mảng. */
function syncChildren<T extends { id: string; position?: number }>(current: T[], incoming: Loose[], make: (i: Loose, id: string, pos: number) => T): T[] {
  void current; // dòng cũ vắng mặt trong payload ⇒ tự biến mất vì kết quả chỉ gồm các dòng của payload
  return incoming.map((i, pos) => make(i, typeof i.id === 'string' ? i.id : crypto.randomUUID(), pos));
}

export function applyInput(db: MockDb, b: Loose, base: AdminLesson | null, now: string): AdminLesson {
  const skill = resolveSkill(db, b);
  const level = b.level as JlptLevel;
  const vocab = syncChildren(base?.vocab ?? [], (b.vocab as Loose[]) ?? [], (i, id, pos) => ({
    id, position: pos, kanji: str(i.kanji), furigana: str(i.furigana), romaji: opt(i.romaji), hanViet: opt(i.hanViet), meaning: str(i.meaning),
    exampleJp: opt(i.exampleJp), exampleVi: opt(i.exampleVi), tip: opt(i.tip), audioUrl: opt(i.audioUrl),
  }));
  const grammars = syncChildren(base?.grammars ?? [], (b.grammars as Loose[]) ?? [], (i, id, pos) => ({
    id, position: pos, pattern: str(i.pattern), structure: str(i.structure), meaning: str(i.meaning), nuance: opt(i.nuance), exampleJp: opt(i.exampleJp), exampleVi: opt(i.exampleVi),
  }));
  const quizzes = syncChildren(base?.quizzes ?? [], (b.quizzes as Loose[]) ?? [], (i, id) => ({
    id, question: str(i.question), hint: opt(i.hint), options: (i.options as string[]).map(str) as [string, string, string, string],
    correctIndex: i.correctIndex as 0 | 1 | 2 | 3, explanation: opt(i.explanation),
  }));
  const sortOrder = base?.sortOrder ?? (typeof b.sortOrder === 'number' ? b.sortOrder : Math.max(0, ...db.lessons.filter((x) => x.level === level).map((x) => x.sortOrder)) + 1);
  return {
    id: base?.id ?? (typeof b.id === 'string' ? b.id : crypto.randomUUID()), level, title: str(b.title), description: str(b.description), skill,
    durationMinutes: b.durationMinutes as number, accessTier: ((b.accessTier as string | undefined) ?? 'free') as AdminLesson['accessTier'],
    status: (b.status as AdminLesson['status'] | undefined) ?? base?.status ?? 'draft', sortOrder,
    vocabCount: vocab.length, grammarCount: grammars.length, vocab, grammars, quizzes,
    version: base ? base.version + 1 : 0, createdAt: base?.createdAt ?? now, updatedAt: now,
  };
}

/** Nhập JSON (BE.md §4.7): validate TOÀN BỘ, gom lỗi theo đường dẫn; dryRun không ghi; có lỗi ⇒ không áp dụng gì. */
export function runImport(db: MockDb, file: unknown, mode: ImportMode, dryRun: boolean, now: string): { report: ImportReport; applied: boolean } {
  const lessons = ((file as Loose | null)?.lessons as Loose[] | undefined) ?? null;
  if (!lessons) return { report: { toCreate: 0, toUpdate: 0, toSoftDelete: 0, errors: [{ path: 'lessons', message: 'Thiếu mảng lessons' }] }, applied: false };
  const errors: ImportError[] = [];
  const ids = new Set<string>();
  lessons.forEach((l, i) => {
    for (const fe of validateLessonInput(l, `lessons[${i}].`)) errors.push({ path: fe.field, message: fe.message });
    if (typeof l.id === 'string') { if (ids.has(l.id)) errors.push({ path: `lessons[${i}].id`, message: 'Trùng id trong tệp' }); ids.add(l.id); }
    for (const fe of foreignChildIds(db, l, typeof l.id === 'string' ? l.id : null, `lessons[${i}].`)) errors.push({ path: fe.field, message: fe.message });
  });
  const toUpdate = lessons.filter((l) => typeof l.id === 'string' && db.lessons.some((x) => x.id === l.id)).length;
  const report: ImportReport = {
    toCreate: lessons.length - toUpdate, toUpdate,
    toSoftDelete: mode === 'replace' ? db.lessons.filter((x) => !ids.has(x.id)).length : 0, errors,
  };
  if (errors.length > 0 || dryRun) return { report, applied: false };
  const kept = new Set<string>();
  for (const l of lessons) {
    const base = typeof l.id === 'string' ? db.lessons.find((x) => x.id === l.id) ?? null : null;
    const next = applyInput(db, l, base, now);
    if (base) db.lessons[db.lessons.indexOf(base)] = next; else db.lessons.push(next);
    kept.add(next.id);
  }
  if (mode === 'replace') db.lessons = db.lessons.filter((x) => kept.has(x.id));   // chỉ xóa MỀM bài vắng mặt (mock: bỏ khỏi danh sách)
  return { report, applied: true };
}

export type { LessonInput };
