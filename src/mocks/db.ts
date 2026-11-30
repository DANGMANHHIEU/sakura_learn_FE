import { FALLBACK_LEVEL_META, LEVELS } from '@/lib/constants';
import type { AdminLesson, JlptLevelMeta, Me, Order, Skill } from '@/types/curriculum';
import { buildSeedLessons, seedPlans, seedSkills, uuid } from './seed';

export interface MockUser {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: 'student' | 'admin';
  proUntil?: string;
}

/** Trạng thái "server" giả trong bộ nhớ. */
export class MockDb {
  users: MockUser[] = [];
  lessons: AdminLesson[] = buildSeedLessons();
  skills: Skill[] = [...seedSkills];
  plans = seedPlans;
  levels: JlptLevelMeta[] = LEVELS.map((l) => FALLBACK_LEVEL_META[l]);
  orders: (Order & { userId: string })[] = [];
  /** refresh token -> userId (giả lập cookie HttpOnly) */
  refreshTokens = new Map<string, string>();
  completed = new Map<string, Set<string>>();
  cards = new Map<string, Map<string, 'mastered' | 'review'>>();
  xp = new Map<string, number>();
  /** Số lần chạm thẻ trong ngày (BE: user_daily_activity.cards_reviewed — mỗi lần ghi tiến độ thẻ +1). */
  cardTouches = new Map<string, number>();
  settings = new Map<string, { dailyCardsGoal: number; dailyListeningGoalMin: number; lastLevel: string }>();
  awarded = new Set<string>();
  seq = 10_000;

  constructor() {
    this.users = [
      { id: uuid(1), email: 'student@sakura.vn', password: 'password123', fullName: 'Học viên Mẫu', role: 'student' },
      { id: uuid(2), email: 'admin@sakura.vn', password: 'admin12345', fullName: 'Quản trị viên', role: 'admin' },
      { id: uuid(3), email: 'pro@sakura.vn', password: 'password123', fullName: 'Học viên Pro', role: 'student', proUntil: '2099-01-01T00:00:00.000Z' },
    ];
  }

  nextId() {
    return uuid(++this.seq);
  }
  userByEmail(email: string) {
    return this.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  }
  userById(id: string) {
    return this.users.find((u) => u.id === id);
  }
  isPro(u: MockUser) {
    return !!u.proUntil && new Date(u.proUntil).getTime() > Date.now();
  }
  toMe(u: MockUser): Me {
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      subscription: this.isPro(u) ? { tier: 'pro', endsAt: u.proUntil } : { tier: 'free' },
    };
  }
  awardXp(userId: string, source: string, ref: string, points: number) {
    const key = `${userId}|${source}|${ref}`;
    if (this.awarded.has(key)) return 0;
    this.awarded.add(key);
    this.xp.set(userId, (this.xp.get(userId) ?? 0) + points);
    return points;
  }
  totalXp(userId: string) {
    return this.xp.get(userId) ?? 0;
  }
}

export const mockDb = new MockDb();

/** Đặt lại "server" giả về trạng thái ban đầu (dùng giữa các test). */
export function resetMockDb() {
  Object.assign(mockDb, new MockDb());
}

// Giữ phiên qua F5 khi chạy MSW trong trình duyệt (chỉ dành cho mock, thay cho cookie HttpOnly thật).
const KEY = 'mock.refreshTokens';
export function persistRefreshTokens() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...mockDb.refreshTokens]));
  } catch {
    /* không có localStorage (test/private mode) */
  }
}
export function restoreRefreshTokens() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) mockDb.refreshTokens = new Map(JSON.parse(raw) as [string, string][]);
  } catch {
    /* bỏ qua */
  }
}
