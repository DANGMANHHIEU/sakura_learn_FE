// Hợp đồng Admin CMS thực tế của BE (BE.md §4; kiểm bằng test tích hợp phía BE).
import type { AdminLesson, JlptLevel, PublishStatus, Skill } from './curriculum';

export type { AdminLesson };

/** Một dòng của bảng quản trị — KHÔNG chứa dòng con (chi tiết: GET /admin/lessons/{id}). */
export interface AdminLessonRow {
  id: string;
  level: JlptLevel;
  title: string;
  description: string;
  skill: Skill;
  durationMinutes: number;
  accessTier: string;
  status: PublishStatus;
  sortOrder: number;
  vocabCount: number;
  grammarCount: number;
  quizCount: number;
  firstGrammar?: string | null;
  version: number;
  updatedAt: string;
}

export interface AdminPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
}

export interface AdminStats {
  totalLessons: number;
  published: number;
  totalFlashcards: number;
  drafts: number;
}

export interface AdminListParams {
  level?: JlptLevel;
  q?: string;
  status?: PublishStatus;
  page?: number;
  size?: number;
}

export interface VocabInput {
  id?: string;
  kanji: string;
  furigana: string;
  romaji?: string;
  hanViet?: string;
  meaning: string;
  exampleJp?: string;
  exampleVi?: string;
  tip?: string;
  audioUrl?: string;
}
export interface GrammarInput {
  id?: string;
  pattern: string;
  structure: string;
  meaning: string;
  nuance?: string;
  exampleJp?: string;
  exampleVi?: string;
}
export interface QuizInput {
  id?: string;
  question: string;
  hint?: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

/** Body POST/PUT: trạng thái mong muốn ĐẦY ĐỦ (dòng con: id cũ ⇒ sửa, id mới ⇒ thêm, vắng mặt ⇒ xóa). */
export interface LessonInput {
  id?: string;
  level: JlptLevel;
  skillId: string;
  title: string;
  description: string;
  durationMinutes: number;
  /** 'free' hoặc mã quyền */
  accessTier: string;
  status: PublishStatus;
  /** Bắt buộc cho PUT (khóa lạc quan) */
  version?: number;
  vocab: VocabInput[];
  grammars: GrammarInput[];
  quizzes: QuizInput[];
}

export type ImportMode = 'merge' | 'replace';
export interface ImportError {
  path: string;
  message: string;
}
export interface ImportReport {
  toCreate: number;
  toUpdate: number;
  toSoftDelete: number;
  errors: ImportError[];
}
