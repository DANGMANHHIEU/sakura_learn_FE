import { z } from 'zod';
import type { AdminLesson } from '@/types/curriculum';
import type { LessonInput } from '@/types/admin';

export const NEW_SKILL = '__new__';
const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`);
const required = (max: number) => text(max).min(1, 'Không được rỗng');
const optional = (max: number) => text(max);

// Khớp bộ ràng buộc của BE (BE.md §4.9 / DDL): mọi lỗi từ BE (fieldErrors) vẫn được gán lại vào đúng ô.
const vocab = z.object({
  uid: z.string(),
  kanji: required(100), furigana: required(150), romaji: optional(200), hanViet: optional(150), meaning: required(2000),
  exampleJp: optional(2000), exampleVi: optional(2000), tip: optional(2000), audioUrl: optional(2000),
});
const grammar = z.object({
  uid: z.string(),
  pattern: required(200), structure: required(300), meaning: required(2000), nuance: optional(2000), exampleJp: optional(2000), exampleVi: optional(2000),
});
const quiz = z.object({
  uid: z.string(),
  question: required(2000), hint: optional(2000),
  options: z.tuple([required(500), required(500), required(500), required(500)]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: optional(2000),
});

/** `publish = true`: xuất bản cần ≥ 1 từ vựng, ≥ 1 ngữ pháp, ≥ 1 quiz (BE: LessonPublishPolicy). Nháp được phép thiếu. */
export function makeLessonSchema(publish: boolean) {
  return z
    .object({
      level: z.enum(['N5', 'N4', 'N3', 'N2', 'N1']),
      accessTier: z.string().regex(/^(free|[a-z][a-z0-9_]{1,29})$/, 'Gói không hợp lệ'),
      skillId: z.string().min(1, 'Cần chọn kỹ năng'),
      newSkillName: z.string(),
      title: required(255),
      durationMinutes: z.number({ invalid_type_error: 'Nhập số phút' }).int('Phải là số nguyên').min(1, 'Tối thiểu 1 phút').max(600, 'Tối đa 600 phút'),
      description: z.string().trim().min(1, 'Mô tả không được rỗng'),
      vocab: z.array(vocab).max(200, 'Tối đa 200 từ vựng'),
      grammars: z.array(grammar).max(50, 'Tối đa 50 mẫu ngữ pháp'),
      quizzes: z.array(quiz).max(50, 'Tối đa 50 câu hỏi'),
    })
    .superRefine((v, ctx) => {
      if (v.skillId === NEW_SKILL) {
        const n = v.newSkillName.trim();
        if (!n || n.length > 80) ctx.addIssue({ code: 'custom', path: ['newSkillName'], message: 'Tên phân loại 1–80 ký tự' });
      }
      if (publish) {
        if (v.vocab.length < 1) ctx.addIssue({ code: 'custom', path: ['vocab'], message: 'Cần ít nhất 1 từ vựng để xuất bản' });
        if (v.grammars.length < 1) ctx.addIssue({ code: 'custom', path: ['grammars'], message: 'Cần ít nhất 1 mẫu ngữ pháp để xuất bản' });
        if (v.quizzes.length < 1) ctx.addIssue({ code: 'custom', path: ['quizzes'], message: 'Cần ít nhất 1 câu hỏi để xuất bản' });
      }
    });
}

export type LessonFormValues = z.infer<ReturnType<typeof makeLessonSchema>>;

export const emptyVocab = () => ({ uid: crypto.randomUUID(), kanji: '', furigana: '', romaji: '', hanViet: '', meaning: '', exampleJp: '', exampleVi: '', tip: '', audioUrl: '' });
export const emptyGrammar = () => ({ uid: crypto.randomUUID(), pattern: '', structure: '', meaning: '', nuance: '', exampleJp: '', exampleVi: '' });
export const emptyQuiz = () => ({ uid: crypto.randomUUID(), question: '', hint: '', options: ['', '', '', ''] as [string, string, string, string], correctIndex: 0, explanation: '' });

/** Bài có sẵn → giá trị form. Giữ NGUYÊN mọi trường tùy chọn (tip/romaji/hint/audioUrl/hanViet) để PUT không làm rơi. */
export function toFormValues(l: AdminLesson | null): LessonFormValues {
  if (!l) {
    return { level: 'N5', accessTier: 'free', skillId: '', newSkillName: '', title: '', durationMinutes: 30, description: '', vocab: [emptyVocab()], grammars: [emptyGrammar()], quizzes: [emptyQuiz()] };
  }
  return {
    level: l.level, accessTier: l.accessTier, skillId: l.skill.id, newSkillName: '', title: l.title, durationMinutes: l.durationMinutes, description: l.description,
    vocab: l.vocab.map((v) => ({ uid: v.id, kanji: v.kanji, furigana: v.furigana, romaji: v.romaji ?? '', hanViet: v.hanViet ?? '', meaning: v.meaning, exampleJp: v.exampleJp ?? '', exampleVi: v.exampleVi ?? '', tip: v.tip ?? '', audioUrl: v.audioUrl ?? '' })),
    grammars: l.grammars.map((g) => ({ uid: g.id, pattern: g.pattern, structure: g.structure, meaning: g.meaning, nuance: g.nuance ?? '', exampleJp: g.exampleJp ?? '', exampleVi: g.exampleVi ?? '' })),
    quizzes: l.quizzes.map((q) => ({ uid: q.id, question: q.question, hint: q.hint ?? '', options: [...q.options] as [string, string, string, string], correctIndex: q.correctIndex, explanation: q.explanation ?? '' })),
  };
}

const o = (s: string) => (s.trim() === '' ? undefined : s.trim());

/** Giá trị form → body BE: id dòng cũ giữ nguyên (⇒ UPDATE), id dòng mới do FE sinh (⇒ INSERT), position = thứ tự mảng. */
export function toPayload(v: LessonFormValues, skillId: string, status: 'draft' | 'published', version?: number): LessonInput {
  return {
    level: v.level, skillId, title: v.title.trim(), description: v.description.trim(), durationMinutes: v.durationMinutes, accessTier: v.accessTier, status,
    ...(version !== undefined ? { version } : {}),
    vocab: v.vocab.map((x) => ({ id: x.uid, kanji: x.kanji.trim(), furigana: x.furigana.trim(), romaji: o(x.romaji ?? ''), hanViet: o(x.hanViet ?? ''), meaning: x.meaning.trim(), exampleJp: o(x.exampleJp ?? ''), exampleVi: o(x.exampleVi ?? ''), tip: o(x.tip ?? ''), audioUrl: o(x.audioUrl ?? '') })),
    grammars: v.grammars.map((x) => ({ id: x.uid, pattern: x.pattern.trim(), structure: x.structure.trim(), meaning: x.meaning.trim(), nuance: o(x.nuance ?? ''), exampleJp: o(x.exampleJp ?? ''), exampleVi: o(x.exampleVi ?? '') })),
    quizzes: v.quizzes.map((x) => ({ id: x.uid, question: x.question.trim(), hint: o(x.hint ?? ''), options: x.options.map((s) => s.trim()), correctIndex: x.correctIndex, explanation: o(x.explanation ?? '') })),
  };
}

/** `vocab[0].kanji` → `vocab.0.kanji` (đường dẫn BE → tên field RHF). */
export const toFieldName = (path: string) => path.replace(/\[(\d+)\]/g, '.$1');
