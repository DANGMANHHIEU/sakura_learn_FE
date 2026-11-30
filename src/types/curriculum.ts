// Type FE theo FE.md §5.1 (ID là UUID, tiền VND số nguyên, enum JSON chữ thường).
export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type AccessTier = 'free' | 'pro'; // 'free' hoặc MÃ QUYỀN; FE dùng `locked` từ BE
export type PublishStatus = 'published' | 'draft';
export type WorkspaceTab = 'curriculum' | 'flashcards' | 'grammar';

export interface Skill {
  id: string;
  name: string;
}

export interface JlptLevelMeta {
  level: JlptLevel;
  label: string;
  title: string;
  vocabGoal: string;
  grammarGoal: string;
  sampleSentenceJp: string;
}

export interface VocabularyItem {
  id: string;
  position: number;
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

export interface GrammarPattern {
  id: string;
  position: number;
  pattern: string;
  structure: string;
  meaning: string;
  nuance?: string;
  exampleJp?: string;
  exampleVi?: string;
}

/** Thẻ flashcard (GET /levels/{level}/flashcards): từ vựng + bài chứa nó + trạng thái học (nếu có). */
export interface Flashcard extends VocabularyItem {
  lessonId: string;
  status?: 'mastered' | 'review';
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  hint?: string;
}
export interface AdminQuizQuestion extends QuizQuestion {
  correctIndex: 0 | 1 | 2 | 3;
  explanation?: string;
}
export interface QuizAnswerResult {
  correct: boolean;
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  xpAwarded: number;
  totalXp: number;
}

/** Kết quả ghi tiến độ thẻ/bài (PUT …/progress). */
export interface XpResult {
  xpAwarded: number;
  totalXp: number;
}

export interface MeSettings {
  dailyCardsGoal: number;
  dailyListeningGoalMin: number;
  lastLevel: JlptLevel;
}

export interface LessonSummary {
  id: string;
  level: JlptLevel;
  title: string;
  description: string;
  skill: Skill;
  durationMinutes: number;
  accessTier: AccessTier;
  sortOrder: number;
  vocabCount: number;
  grammarCount: number;
  locked: boolean;
  completed: boolean;
}

export interface LessonDetail extends Omit<LessonSummary, 'locked'> {
  vocab: VocabularyItem[];
  grammars: GrammarPattern[];
  quizzes: QuizQuestion[];
}

export interface AdminLesson extends Omit<LessonDetail, 'quizzes' | 'completed'> {
  status: PublishStatus;
  quizzes: AdminQuizQuestion[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface MeStats {
  xp: number;
  streakDays: number;
  completedLessonIds: string[];
  daily: { cardsDone: number; cardsGoal: number; listeningMinutes: number; listeningGoal: number };
}

export interface Me {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  role: 'student' | 'admin';
  subscription: { tier: AccessTier; endsAt?: string };
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  description?: string;
  priceVnd: number;
  periodLabel?: string;
  durationDays?: number | null;
  badge?: string;
  features: { text: string; included: boolean }[];
  purchasable: boolean;
}
export type OrderStatus = 'pending' | 'paid' | 'expired' | 'failed';
export interface Order {
  id: string;
  planId: string;
  amountVnd: number;
  status: OrderStatus;
  transferContent: string;
  qrImageUrl: string;
  expiresAt: string;
}

/** RFC 7807 (FE.md §10.2; BE.md §1.4 thêm requestId) */
export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  fieldErrors?: { field: string; message: string }[];
  requestId?: string;
}

export interface AuthResponse {
  accessToken: string;
}
