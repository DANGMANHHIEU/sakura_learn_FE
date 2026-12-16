import { http, HttpResponse, type HttpHandler } from 'msw';
import type { AdminLesson, JlptLevel, LessonDetail, LessonSummary, Order, ProblemDetail } from '@/types/curriculum';
import { applyInput, foreignChildIds, publishErrors, runImport, toRow, unaccent, validateLessonInput } from './adminLogic';
import { mockDb as db, persistRefreshTokens, type MockUser } from './db';

const P = '*/api/v1';
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const problem = (status: number, code: string, title: string, extra: Partial<ProblemDetail> = {}, headers?: HeadersInit) =>
  HttpResponse.json(
    { type: `https://sakuralearn.vn/problems/${code.toLowerCase().replace(/_/g, '-')}`, title, status, code, requestId: `mock-${Date.now()}`, ...extra } satisfies ProblemDetail,
    { status, headers: { 'Content-Type': 'application/problem+json', ...headers } },
  );

/** accessToken giả: "mock.<userId>.<n>" */
const mintToken = (u: MockUser) => `mock.${u.id}.${++db.seq}`;
const mintRefresh = (u: MockUser) => {
  const t = `rt-${crypto.randomUUID()}`;
  db.refreshTokens.set(t, u.id);
  persistRefreshTokens();
  return t;
};
const refreshCookie = (t: string) => `refresh_token=${t}; Path=/api/v1/auth; HttpOnly; SameSite=Lax`;

function currentUser(request: Request): MockUser | null {
  const m = /^Bearer mock\.([^.]+)\./.exec(request.headers.get('Authorization') ?? '');
  return (m && db.userById(m[1]!)) || null;
}
const unauth = () => problem(401, 'UNAUTHENTICATED', 'Chưa đăng nhập');
const forbidden = () => problem(403, 'FORBIDDEN', 'Không có quyền truy cập');

function withUser(fn: (u: MockUser, ctx: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => Response | Promise<Response>) {
  return ({ request, params }: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => {
    const u = currentUser(request);
    return u ? fn(u, { request, params }) : unauth();
  };
}
/** Endpoint công khai (học thử): không có Bearer ⇒ khách = gói Free, không có tiến độ, không bao giờ được ghi. */
const GUEST: MockUser = { id: '__guest__', email: '', password: '', fullName: 'Khách', role: 'student' };
const isGuest = (u: MockUser) => u === GUEST;
function withViewer(fn: Parameters<typeof withUser>[0]) {
  return ({ request, params }: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => fn(currentUser(request) ?? GUEST, { request, params });
}
const withAdmin = (fn: Parameters<typeof withUser>[0]) => withUser((u, c) => (u.role === 'admin' ? fn(u, c) : forbidden()));

const published = (l: AdminLesson) => l.status === 'published';
const canView = (u: MockUser, l: AdminLesson) => l.accessTier === 'free' || db.isPro(u);

function summary(u: MockUser, l: AdminLesson): LessonSummary {
  return {
    id: l.id, level: l.level, title: l.title, description: l.description, skill: l.skill,
    durationMinutes: l.durationMinutes, accessTier: l.accessTier, sortOrder: l.sortOrder,
    vocabCount: l.vocab.length, grammarCount: l.grammars.length,
    locked: !canView(u, l), completed: !!db.completed.get(u.id)?.has(l.id),
  };
}
function detail(u: MockUser, l: AdminLesson): LessonDetail {
  return {
    id: l.id, level: l.level, title: l.title, description: l.description, skill: l.skill,
    durationMinutes: l.durationMinutes, accessTier: l.accessTier, sortOrder: l.sortOrder,
    vocabCount: l.vocab.length, grammarCount: l.grammars.length,
    vocab: l.vocab, grammars: l.grammars,
    // Quiz học viên: KHÔNG có correctIndex / explanation (FE.md D5)
    quizzes: l.quizzes.map(({ id, question, options, hint }) => ({ id, question, options, hint })),
    completed: !!db.completed.get(u.id)?.has(l.id),
  };
}
const asLevel = (v: unknown) => String(v).toUpperCase() as JlptLevel;

const auth: HttpHandler[] = [
  http.post(`${P}/auth/register`, async ({ request }) => {
    const b = (await request.json()) as { email?: string; password?: string; confirmPassword?: string; fullName?: string };
    const fieldErrors: { field: string; message: string }[] = [];
    if (!b.email || !/^\S+@\S+\.\S+$/.test(b.email)) fieldErrors.push({ field: 'email', message: 'Email không hợp lệ' });
    if (!b.password || b.password.length < 8) fieldErrors.push({ field: 'password', message: 'Mật khẩu tối thiểu 8 ký tự' });
    if (!b.confirmPassword) fieldErrors.push({ field: 'confirmPassword', message: 'Vui lòng nhập lại mật khẩu' });
    else if (b.password && b.confirmPassword !== b.password) fieldErrors.push({ field: 'confirmPassword', message: 'Mật khẩu xác nhận không khớp' });
    if (!b.fullName?.trim()) fieldErrors.push({ field: 'fullName', message: 'Vui lòng nhập họ tên' });
    if (fieldErrors.length) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors });
    if (db.userByEmail(b.email!)) return problem(409, 'EMAIL_TAKEN', 'Email đã được đăng ký');
    const u: MockUser = { id: db.nextId(), email: b.email!.trim(), password: b.password!, fullName: b.fullName!.trim(), role: 'student' };
    db.users.push(u);
    return HttpResponse.json({ accessToken: mintToken(u), tokenType: 'Bearer', expiresIn: 900 }, { status: 201, headers: { 'Set-Cookie': refreshCookie(mintRefresh(u)) } });
  }),
  http.post(`${P}/auth/login`, async ({ request }) => {
    const b = (await request.json()) as { email?: string; password?: string };
    const u = b.email ? db.userByEmail(b.email) : undefined;
    if (!u || u.password !== b.password) return problem(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    return HttpResponse.json({ accessToken: mintToken(u), tokenType: 'Bearer', expiresIn: 900 }, { headers: { 'Set-Cookie': refreshCookie(mintRefresh(u)) } });
  }),
  http.post(`${P}/auth/refresh`, ({ cookies }) => {
    const old = cookies.refresh_token ?? '';
    const uid = db.refreshTokens.get(old) ?? [...db.refreshTokens.entries()].at(-1)?.[1]; // mock: cookie có thể không có khi MSW chạy ở trình duyệt
    const u = uid ? db.userById(uid) : undefined;
    if (!u) return problem(401, 'UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn');
    db.refreshTokens.delete(old);
    return HttpResponse.json({ accessToken: mintToken(u), tokenType: 'Bearer', expiresIn: 900 }, { headers: { 'Set-Cookie': refreshCookie(mintRefresh(u)) } });
  }),
  http.post(`${P}/auth/logout`, ({ cookies }) => {
    if (cookies.refresh_token) db.refreshTokens.delete(cookies.refresh_token);
    else db.refreshTokens.clear();
    persistRefreshTokens();
    return new HttpResponse(null, { status: 204, headers: { 'Set-Cookie': 'refresh_token=; Path=/api/v1/auth; Max-Age=0' } });
  }),
  http.get(`${P}/auth/oauth2/:provider`, ({ params, request }) => {
    const provider = String(params.provider ?? '').toLowerCase();
    if (provider !== 'google' && provider !== 'facebook') {
      return HttpResponse.redirect(new URL('/login?oauth_error=provider_unavailable', request.url).toString(), 302);
    }
    const email = provider === 'google' ? 'google.user@sakura.vn' : 'facebook.user@sakura.vn';
    let u = db.userByEmail(email);
    if (!u) {
      u = {
        id: db.nextId(),
        email,
        password: '',
        fullName: provider === 'google' ? 'Học viên Google' : 'Học viên Facebook',
        role: 'student',
      };
      db.users.push(u);
    }
    const next = new URL(request.url).searchParams.get('next') ?? '';
    const cb = next ? `/auth/callback?next=${encodeURIComponent(next)}` : '/auth/callback';
    return new HttpResponse(null, {
      status: 302,
      headers: {
        Location: new URL(cb, request.url).toString(),
        'Set-Cookie': refreshCookie(mintRefresh(u)),
      },
    });
  }),
];

const learner: HttpHandler[] = [
  http.get(`${P}/me`, withUser((u) => HttpResponse.json(db.toMe(u)))),
  http.get(`${P}/me/stats`, withUser((u) => {
    const st = db.settings.get(u.id);
    return HttpResponse.json({
      xp: db.totalXp(u.id), streakDays: db.cardTouches.get(u.id) || db.completed.get(u.id)?.size || db.totalXp(u.id) > 0 ? 1 : 0,
      completedLessonIds: [...(db.completed.get(u.id) ?? [])],
      daily: { cardsDone: db.cardTouches.get(u.id) ?? 0, cardsGoal: st?.dailyCardsGoal ?? 20, listeningMinutes: 0, listeningGoal: st?.dailyListeningGoalMin ?? 10 },
    });
  })),
  http.patch(`${P}/me/settings`, withUser(async (u, { request }) => {
    const b = (await request.json()) as { dailyCardsGoal?: number; dailyListeningGoalMin?: number; lastLevel?: string };
    const fieldErrors: { field: string; message: string }[] = [];
    if (b.dailyCardsGoal !== undefined && (b.dailyCardsGoal < 1 || b.dailyCardsGoal > 500)) fieldErrors.push({ field: 'dailyCardsGoal', message: 'Từ 1 đến 500' });
    if (b.dailyListeningGoalMin !== undefined && (b.dailyListeningGoalMin < 1 || b.dailyListeningGoalMin > 600)) fieldErrors.push({ field: 'dailyListeningGoalMin', message: 'Từ 1 đến 600' });
    if (fieldErrors.length) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors });
    const cur = db.settings.get(u.id) ?? { dailyCardsGoal: 20, dailyListeningGoalMin: 10, lastLevel: 'N5' };
    const next = { ...cur, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)) };
    db.settings.set(u.id, next);
    return HttpResponse.json(next);
  })),
  http.get(`${P}/levels`, withViewer(() => HttpResponse.json(db.levels, { headers: { 'Cache-Control': 'public, max-age=3600' } }))),
  http.get(`${P}/levels/:level/lessons`, withViewer((u, { params }) =>
    HttpResponse.json(db.lessons.filter((l) => l.level === asLevel(params.level) && published(l)).sort((a, b) => a.sortOrder - b.sortOrder).map((l) => summary(u, l))),
  )),
  http.get(`${P}/levels/:level/flashcards`, withViewer((u, { params }) =>
    HttpResponse.json(
      db.lessons.filter((l) => l.level === asLevel(params.level) && published(l) && canView(u, l)).sort((a, b) => a.sortOrder - b.sortOrder)
        .flatMap((l) => l.vocab.map((v) => ({ ...v, lessonId: l.id, status: db.cards.get(u.id)?.get(v.id) }))),
    ),
  )),
  http.get(`${P}/lessons/:id`, withViewer((u, { params }) => {
    const l = db.lessons.find((x) => x.id === params.id && published(x));
    if (!l) return problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
    if (!canView(u, l)) return problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Sakura Pro', { detail: 'Bài học này thuộc gói Pro.' });
    return HttpResponse.json(detail(u, l));
  })),
  http.put(`${P}/lessons/:id/progress`, withUser(async (u, { params, request }) => {
    const l = db.lessons.find((x) => x.id === params.id && published(x));
    if (!l) return problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
    if (!canView(u, l)) return problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Sakura Pro');
    const { completed } = (await request.json()) as { completed: boolean };
    const set = db.completed.get(u.id) ?? new Set<string>();
    db.completed.set(u.id, set);
    let xpAwarded = 0;
    if (completed) { set.add(l.id); xpAwarded = db.awardXp(u.id, 'lesson', l.id, 50); } else set.delete(l.id);
    return HttpResponse.json({ xpAwarded, totalXp: db.totalXp(u.id) });
  })),
  http.put(`${P}/cards/:vocabId/progress`, withUser(async (u, { params, request }) => {
    const l = db.lessons.find((x) => x.vocab.some((v) => v.id === params.vocabId));
    if (!l) return problem(404, 'NOT_FOUND', 'Không tìm thấy thẻ');
    if (!canView(u, l)) return problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Sakura Pro');
    const { status } = (await request.json()) as { status: 'mastered' | 'review' };
    if (status !== 'mastered' && status !== 'review') return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'status', message: 'status phải là mastered hoặc review' }] });
    const m = db.cards.get(u.id) ?? new Map();
    db.cards.set(u.id, m);
    m.set(String(params.vocabId), status);
    db.cardTouches.set(u.id, (db.cardTouches.get(u.id) ?? 0) + 1);
    const xpAwarded = status === 'mastered' ? db.awardXp(u.id, 'card', String(params.vocabId), 10) : 0;
    return HttpResponse.json({ xpAwarded, totalXp: db.totalXp(u.id) });
  })),
  http.post(`${P}/quiz-questions/:id/answers`, withViewer(async (u, { params, request }) => {
    const l = db.lessons.find((x) => x.quizzes.some((q) => q.id === params.id));
    const q = l?.quizzes.find((x) => x.id === params.id);
    if (!l || !q) return problem(404, 'NOT_FOUND', 'Không tìm thấy câu hỏi');
    if (!canView(u, l)) return problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Sakura Pro');
    const { selectedIndex } = (await request.json()) as { selectedIndex: number };
    if (![0, 1, 2, 3].includes(selectedIndex)) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'selectedIndex', message: 'Phải từ 0 đến 3' }] });
    const correct = selectedIndex === q.correctIndex;
    if (isGuest(u)) return HttpResponse.json({ correct, correctIndex: q.correctIndex, explanation: q.explanation, xpAwarded: 0, totalXp: 0 });   // khách: chỉ chấm
    const xpAwarded = correct ? db.awardXp(u.id, 'quiz', q.id, 20) : 0;
    return HttpResponse.json({ correct, correctIndex: q.correctIndex, explanation: q.explanation, xpAwarded, totalXp: db.totalXp(u.id) });
  })),
];

/** Đơn trả cho FE: KHÔNG có userId (chỉ mock giữ để kiểm chủ đơn). */
const pubOrder = ({ userId: _u, ...o }: Order & { userId: string }): Order => o;

const billing: HttpHandler[] = [
  // BE bỏ khóa null (spring.jackson non_null): gói Free không có durationDays/badge
  http.get(`${P}/plans`, withUser(() => HttpResponse.json(db.plans.map((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v != null)))))),
  http.post(`${P}/orders`, withUser(async (u, { request }) => {
    const { planId } = (await request.json()) as { planId: string };
    const plan = db.plans.find((p) => p.id === planId);
    if (!plan || !plan.purchasable) return problem(422, 'PLAN_NOT_PURCHASABLE', 'Gói không thể mua');
    const existing = db.orders.find((o) => o.userId === u.id && o.planId === planId && o.status === 'pending' && new Date(o.expiresAt) > new Date());
    if (existing) return HttpResponse.json(pubOrder(existing));
    if (db.orders.filter((o) => o.userId === u.id).length >= 5) return problem(429, 'RATE_LIMITED', 'Tạo đơn quá nhanh, thử lại sau', {}, { 'Retry-After': '600' });   // BE: ≤ 5 đơn/giờ/user
    const code = 'SAKURA' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    const o = { id: db.nextId(), userId: u.id, planId, amountVnd: plan.priceVnd, status: 'pending' as const, transferContent: code, qrImageUrl: `https://img.vietqr.io/image/MOCK-0000-compact.png?amount=${plan.priceVnd}&addInfo=${code}`, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
    db.orders.push(o);
    return HttpResponse.json(pubOrder(o), { status: 201 });
  })),
  http.get(`${P}/orders/:id`, withUser((u, { params }) => {
    const o = db.orders.find((x) => x.id === params.id && x.userId === u.id); // không phải chủ đơn => 404 (chống IDOR)
    if (!o) return problem(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
    if (o.status === 'pending' && new Date(o.expiresAt) < new Date()) o.status = 'expired';
    return HttpResponse.json(pubOrder(o));
  })),
  // Dev-only (FE.md §8.4): giả lập webhook thanh toán
  http.post(`${P}/dev/orders/:id/mark-paid`, withUser((u, { params }) => {
    const o = db.orders.find((x) => x.id === params.id && x.userId === u.id);
    if (!o) return problem(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
    const plan = db.plans.find((p) => p.id === o.planId)!;
    o.status = 'paid';
    u.proUntil = new Date(Math.max(Date.now(), u.proUntil ? Date.parse(u.proUntil) : 0) + (plan.durationDays ?? 0) * 86_400_000).toISOString();
    return HttpResponse.json({ result: 'matched' });                     // BE dev: {result}
  })),
  http.post(`${P}/dev/me/downgrade`, withUser((u) => { const was = !!u.proUntil; u.proUntil = undefined; return HttpResponse.json({ canceled: was ? 1 : 0 }); })),
];

const adminHandlers: HttpHandler[] = [
  http.get(`${P}/admin/stats`, withAdmin(() =>
    HttpResponse.json({
      totalLessons: db.lessons.length,
      published: db.lessons.filter(published).length,
      totalFlashcards: db.lessons.reduce((n, l) => n + l.vocab.length, 0),
      drafts: db.lessons.filter((l) => !published(l)).length,
    }),
  )),
  http.get(`${P}/admin/skills`, withAdmin(() => HttpResponse.json([...db.skills].sort((a, b) => a.name.localeCompare(b.name, 'vi'))))),
  http.post(`${P}/admin/skills`, withAdmin(async (_u, { request }) => {
    const name = ((await request.json()) as { name?: string }).name?.trim() ?? '';
    if (!name || name.length > 80) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'name', message: 'Tên kỹ năng 1–80 ký tự' }] });
    let s = db.skills.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!s) { s = { id: db.nextId(), name }; db.skills.push(s); }
    return HttpResponse.json(s);
  })),
  // literal /reorder và /export TRƯỚC /:id (BE: đường dẫn literal được ưu tiên)
  http.put(`${P}/admin/lessons/reorder`, withAdmin(async (_u, { request }) => {
    const { level, orderedIds } = (await request.json()) as { level: string; orderedIds: string[] };
    if (!LEVELS.includes(String(level))) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'level', message: 'Cấp độ phải là N5…N1' }] });
    const mine = db.lessons.filter((l) => l.level === level);
    const same = new Set(orderedIds).size === orderedIds.length && orderedIds.length === mine.length && mine.every((l) => orderedIds.includes(l.id));
    if (!same) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'orderedIds', message: `Phải đủ và đúng tập bài (chưa xóa) của cấp ${level}` }] });
    orderedIds.forEach((id, i) => { db.lessons.find((x) => x.id === id)!.sortOrder = i + 1; });
    return new HttpResponse(null, { status: 204 });
  })),
  http.get(`${P}/admin/lessons/export`, withAdmin(() =>
    new HttpResponse(JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), lessons: db.lessons }), {
      headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="sakuralearn_curriculum_${new Date().toISOString().slice(0, 10)}.json"` },
    }),
  )),
  http.post(`${P}/admin/lessons/import`, withAdmin(async (_u, { request }) => {
    const url = new URL(request.url);
    const mode = url.searchParams.get('mode') === 'replace' ? 'replace' : url.searchParams.get('mode') === 'merge' || !url.searchParams.get('mode') ? 'merge' : null;
    if (!mode) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'mode', message: 'mode phải là merge hoặc replace' }] });
    const dryRun = url.searchParams.get('dryRun') === 'true';
    let parsed: unknown;
    try {
      const form = await request.formData();
      parsed = JSON.parse(await (form.get('file') as File).text());
    } catch {
      return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'file', message: 'Tệp JSON không hợp lệ hoặc vượt giới hạn' }] });
    }
    const { report, applied } = runImport(db, parsed, mode, dryRun, new Date().toISOString());
    if (!dryRun && !applied && report.errors.length > 0) {
      return problem(422, 'VALIDATION_FAILED', 'Tệp nhập có lỗi — không áp dụng gì', { fieldErrors: report.errors.map((e) => ({ field: e.path, message: e.message })) });
    }
    return HttpResponse.json(report);
  })),
  http.get(`${P}/admin/lessons`, withAdmin((_u, { request }) => {
    const url = new URL(request.url);
    const level = url.searchParams.get('level'); const q = unaccent(url.searchParams.get('q') ?? ''); const status = url.searchParams.get('status');
    if (level && !LEVELS.includes(level)) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'level', message: 'Cấp độ phải là N5…N1' }] });
    const page = Number(url.searchParams.get('page') ?? 0); const size = Math.min(100, Number(url.searchParams.get('size') ?? 20));
    const rows = db.lessons.filter((l) => (!level || l.level === level) && (!status || l.status === status) &&
      (!q || unaccent(l.title).includes(q) || unaccent(l.skill.name).includes(q) || l.grammars.some((g) => unaccent(g.pattern).includes(q))))
      .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.sortOrder - b.sortOrder);
    return HttpResponse.json({ content: rows.slice(page * size, page * size + size).map(toRow), page, size, totalElements: rows.length });
  })),
  http.post(`${P}/admin/lessons`, withAdmin(async (_u, { request }) => {
    const b = (await request.json()) as Record<string, unknown>;
    const errs = [...validateLessonInput(b), ...(typeof b.id === 'string' && db.lessons.some((x) => x.id === b.id) ? [{ field: 'id', message: 'id bài học đã tồn tại' }] : []), ...foreignChildIds(db, b, null)];
    if (errs.length) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: errs });
    const l = applyInput(db, b, null, new Date().toISOString());
    db.lessons.push(l);
    return HttpResponse.json(l, { status: 201 });
  })),
  http.get(`${P}/admin/lessons/:id`, withAdmin((_u, { params }) => {
    const l = db.lessons.find((x) => x.id === params.id);
    return l ? HttpResponse.json(l) : problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
  })),
  http.put(`${P}/admin/lessons/:id`, withAdmin(async (_u, { params, request }) => {
    const i = db.lessons.findIndex((x) => x.id === params.id);
    if (i < 0) return problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
    const b = (await request.json()) as Record<string, unknown>;
    const errs = [...validateLessonInput(b), ...(typeof b.version !== 'number' ? [{ field: 'version', message: 'Thiếu version' }] : []), ...foreignChildIds(db, b, db.lessons[i]!.id)];
    if (errs.length) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: errs });
    const cur = db.lessons[i]!;
    if (b.version !== cur.version) return problem(409, 'VERSION_CONFLICT', 'Bài học đã được người khác sửa');
    const next = applyInput(db, b, cur, new Date().toISOString());
    db.lessons[i] = next;
    return HttpResponse.json(next);
  })),
  http.patch(`${P}/admin/lessons/:id`, withAdmin(async (_u, { params, request }) => {
    const l = db.lessons.find((x) => x.id === params.id);
    if (!l) return problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
    const b = (await request.json()) as { status?: string; accessTier?: string };
    if ((b.status === undefined) === (b.accessTier === undefined)) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'status', message: 'Gửi đúng một trong status hoặc accessTier' }] });
    if (b.status !== undefined && b.status !== 'draft' && b.status !== 'published') return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'status', message: 'status phải là draft hoặc published' }] });
    if (b.accessTier !== undefined && b.accessTier !== 'free' && !/^[a-z][a-z0-9_]{1,29}$/.test(b.accessTier)) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'accessTier', message: 'Gói phải là free hoặc một mã quyền hợp lệ' }] });
    if (b.status === 'published') {
      const pe = publishErrors(l.vocab.length, l.grammars.length, l.quizzes.length);
      if (pe.length) return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: pe });
    }
    if (b.status) l.status = b.status;
    if (b.accessTier) l.accessTier = b.accessTier as AdminLesson['accessTier'];
    l.version += 1;
    l.updatedAt = new Date().toISOString();
    return HttpResponse.json(l);
  })),
  http.delete(`${P}/admin/lessons/:id`, withAdmin((_u, { params }) => {
    if (!db.lessons.some((x) => x.id === params.id)) return problem(404, 'NOT_FOUND', 'Không tìm thấy bài học');
    db.lessons = db.lessons.filter((x) => x.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  })),
];

export const handlers: HttpHandler[] = [...auth, ...learner, ...billing, ...adminHandlers];
