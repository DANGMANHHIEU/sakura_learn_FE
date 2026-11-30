import type { JlptLevel, JlptLevelMeta } from '@/types/curriculum';

export const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const LEVEL_BADGE_CLASS: Record<JlptLevel, string> = {
  N5: 'bg-emerald-100 text-emerald-800',
  N4: 'bg-teal-100 text-teal-800',
  N3: 'bg-blue-100 text-blue-900',
  N2: 'bg-indigo-100 text-indigo-800',
  N1: 'bg-rose-100 text-rose-800',
};

/** Bản dự phòng khi GET /levels lỗi (nội dung giống LEVEL_META của prototype). */
export const FALLBACK_LEVEL_META: Record<JlptLevel, JlptLevelMeta> = {
  N5: { level: 'N5', label: 'Nhập môn', title: 'JLPT N5 — Nhập môn & Sơ cấp', vocabGoal: '100 Kanji • 800 Từ vựng', grammarGoal: '85 Cấu trúc căn bản', sampleSentenceJp: '毎日少しずつ日本語を勉強しましょう。' },
  N4: { level: 'N4', label: 'Sơ cấp', title: 'JLPT N4 — Sơ trung cấp', vocabGoal: '300 Kanji • 1.500 Từ vựng', grammarGoal: '130 Cấu trúc giao tiếp', sampleSentenceJp: '日本の文化や習慣についてもっと知りたいです。' },
  N3: { level: 'N3', label: 'Trung cấp', title: 'JLPT N3 — Trung cấp (Cầu nối)', vocabGoal: '650 Kanji • 3.750 Từ vựng', grammarGoal: '180 Cấu trúc trung cấp', sampleSentenceJp: '来月、東京で新しいプロジェクトの会議を行います。' },
  N2: { level: 'N2', label: 'Thương mại', title: 'JLPT N2 — Trung cao cấp & Công sở', vocabGoal: '1.000 Kanji • 6.000 Từ vựng', grammarGoal: '220 Cấu trúc báo chí', sampleSentenceJp: '経験や年齢を問わず、やる気のある方を歓迎します。' },
  N1: { level: 'N1', label: 'Cao cấp', title: 'JLPT N1 — Cao cấp & Học thuật', vocabGoal: '2.136 Kanji • 10.000+ Từ', grammarGoal: '260 Cấu trúc tinh tế', sampleSentenceJp: '急速なデジタル化に伴い、働き方の見直しを余儀なくされている。' },
};

export const TOAST_DURATION_MS = 3600;
