import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { problem } from '@/mocks/handlers';
import { buildSeedLessons, uuid } from '@/mocks/seed';
import { server } from '@/mocks/server';
import { useToastStore } from '@/stores/useToastStore';
import { renderRoutes, signInAs, STUDENT_ID } from '@/test/utils';

const FREE_N5 = uuid(101);
const lesson = buildSeedLessons().find((l) => l.id === FREE_N5)!;
const quiz = lesson.quizzes[0]!;
const wrongIdx = (quiz.correctIndex + 1) % 4;
const LETTERS = ['A', 'B', 'C', 'D'];
const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
const optionBtn = (region: HTMLElement, i: number) => within(region).getAllByRole('button')[i]!;

describe('Bước 4 — flashcard: optimistic update, toast xpAwarded, rollback', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('Đã thuộc ⇒ +10 XP một lần (idempotent), badge trạng thái, XP header và mục tiêu hôm nay cập nhật', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=flashcards']);
    await screen.findByText(/Thẻ 1 \//);
    await user.click(screen.getByRole('button', { name: /Đã thuộc/ }));
    await waitFor(() => expect(toasts().some((m) => /\+10 XP/.test(m))).toBe(true));
    expect(await screen.findByLabelText('Tổng 10 XP')).toBeInTheDocument();
    expect(screen.getByText(/Thẻ 2 \//)).toBeInTheDocument();                  // tự sang thẻ kế
    expect(screen.getByRole('progressbar', { name: 'Thẻ đã ôn' })).toHaveAttribute('aria-valuenow', '1');

    await user.click(screen.getByRole('button', { name: /Thẻ trước/ }));
    expect(screen.getByText(/Thẻ 1 \//)).toBeInTheDocument();
    expect(screen.getByText('Đã thuộc')).toBeInTheDocument();                  // badge từ cache optimistic/refetch
    const before = toasts().filter((m) => /XP/.test(m)).length;
    await user.click(screen.getByRole('button', { name: /Đã thuộc/ }));       // lần 2: BE trả xpAwarded 0
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Thẻ đã ôn' })).toHaveAttribute('aria-valuenow', '2'));
    expect(toasts().filter((m) => /XP/.test(m)).length).toBe(before);          // không toast XP lần nữa
    expect(screen.getByLabelText('Tổng 10 XP')).toBeInTheDocument();
  });

  it('Cần ôn lại ⇒ 0 XP, không toast XP', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=flashcards']);
    await screen.findByText(/Thẻ 1 \//);
    await user.click(screen.getByRole('button', { name: /Cần ôn lại/ }));
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Thẻ đã ôn' })).toHaveAttribute('aria-valuenow', '1'));
    await user.click(screen.getByRole('button', { name: /Thẻ trước/ }));
    expect(screen.getByText('Cần ôn lại', { selector: 'span' })).toBeInTheDocument();
    expect(toasts().some((m) => /XP/.test(m))).toBe(false);
  });

  it('503 ⇒ hoàn tác trạng thái thẻ + thông báo "chưa lưu"; có thể thử lại', async () => {
    server.use(http.put('*/api/v1/cards/:id/progress', () => problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận', {}, { 'Retry-After': '5' })));
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=flashcards']);
    await screen.findByText(/Thẻ 1 \//);
    await user.click(screen.getByRole('button', { name: /Đã thuộc/ }));
    await waitFor(() => expect(toasts().some((m) => /chưa lưu/.test(m))).toBe(true));
    await user.click(screen.getByRole('button', { name: /Thẻ trước/ }));
    expect(screen.getByText(/Thẻ 1 \//)).toBeInTheDocument();
    expect(screen.queryByText('Đã thuộc', { selector: 'span' })).not.toBeInTheDocument();   // đã rollback
    expect(screen.getByLabelText('Tổng 0 XP')).toBeInTheDocument();
    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: /Đã thuộc/ }));                     // thử lại thành công
    await waitFor(() => expect(toasts().some((m) => /\+10 XP/.test(m))).toBe(true));
  });

  it('403 LESSON_REQUIRES_PRO ⇒ rollback + thông báo Pro', async () => {
    server.use(http.put('*/api/v1/cards/:id/progress', () => problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Pro')));
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=flashcards']);
    await screen.findByText(/Thẻ 1 \//);
    await user.click(screen.getByRole('button', { name: /Cần ôn lại/ }));
    await waitFor(() => expect(toasts().some((m) => /gói Pro/.test(m))).toBe(true));
    await user.click(screen.getByRole('button', { name: /Thẻ trước/ }));
    expect(screen.queryByText('Cần ôn lại', { selector: 'span' })).not.toBeInTheDocument();
  });
});

describe('Bước 4 — Mini Quiz chấm thật', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('trả lời sai: tô đỏ/xanh, đáp án đúng + giải thích + dịch nghĩa, khóa lựa chọn, 0 XP', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=grammar']);
    const region = await screen.findByRole('region', { name: 'Mini Quiz' });
    await user.click(optionBtn(region, wrongIdx));
    const res = await within(region).findByRole('status');
    expect(res).toHaveTextContent(new RegExp(`đáp án đúng là ${LETTERS[quiz.correctIndex]}`));
    expect(res).toHaveTextContent((quiz.explanation ?? "").slice(0, 15));
    if (quiz.hint) expect(res).toHaveTextContent('Dịch nghĩa');
    expect(res).not.toHaveTextContent(/\+\d+ XP/);
    for (const b of within(region).getAllByRole('button')) expect(b).toBeDisabled();
    expect(within(region).getByRole('button', { name: /đáp án đúng/ })).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: /bạn chọn sai/ })).toBeInTheDocument();
    expect(toasts().some((m) => /XP/.test(m))).toBe(false);
  });

  it('trả lời đúng: +20 XP (toast + chip) và XP header cập nhật; chỉ một lần', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=grammar']);
    const region = await screen.findByRole('region', { name: 'Mini Quiz' });
    await user.click(optionBtn(region, quiz.correctIndex));
    expect(await within(region).findByText('✅ Chính xác!')).toBeInTheDocument();
    expect(within(region).getByText('+20 XP')).toBeInTheDocument();
    expect(toasts().some((m) => /\+20 XP/.test(m))).toBe(true);
    expect(await screen.findByLabelText('Tổng 20 XP')).toBeInTheDocument();
  });

  it('503 ⇒ chưa lưu gì: toast + vẫn chọn lại được; 403 ⇒ paywall', async () => {
    server.use(http.post('*/api/v1/quiz-questions/:id/answers', () => problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận', {}, { 'Retry-After': '3' })));
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=grammar']);
    const region = await screen.findByRole('region', { name: 'Mini Quiz' });
    await user.click(optionBtn(region, 0));
    await waitFor(() => expect(toasts().some((m) => /chưa lưu/.test(m))).toBe(true));
    await waitFor(() => expect(optionBtn(region, 0)).toBeEnabled());
    server.use(http.post('*/api/v1/quiz-questions/:id/answers', () => problem(403, 'LESSON_REQUIRES_PRO', 'Cần gói Pro')));
    await user.click(optionBtn(region, 0));
    expect(await screen.findByRole('region', { name: /gói Pro/ })).toBeInTheDocument();
  });
});

describe('Bước 4 — hoàn thành bài học', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('hoàn thành ⇒ +50 XP, nút đổi trạng thái, thẻ bài ở nền hiện "Đã hoàn thành"; bỏ hoàn thành ⇒ không XP', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, [`/lessons/${FREE_N5}?level=N5`]);
    const dialog = await screen.findByRole('dialog', { name: /Bài 12: So sánh hơn/ });
    await user.click(await within(dialog).findByRole('button', { name: /Đánh dấu hoàn thành \(\+50 XP\)/ }));
    expect(await within(dialog).findByRole('button', { name: /Đã hoàn thành bài học/ })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(toasts().some((m) => /\+50 XP/.test(m))).toBe(true));
    expect(await screen.findByLabelText('Tổng 50 XP')).toBeInTheDocument();
    expect(screen.getAllByText('Đã hoàn thành').length).toBeGreaterThan(0);

    const n = toasts().length;
    await user.click(within(dialog).getByRole('button', { name: /Đã hoàn thành bài học/ }));
    expect(await within(dialog).findByRole('button', { name: /Đánh dấu hoàn thành/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Tổng 50 XP')).toBeInTheDocument());      // bỏ hoàn thành không đụng XP
    expect(toasts().length).toBe(n);
    await user.click(within(dialog).getByRole('button', { name: /Đánh dấu hoàn thành/ }));      // hoàn thành lại: 0 XP
    await within(dialog).findByRole('button', { name: /Đã hoàn thành bài học/ });
    expect(toasts().filter((m) => /\+50 XP/.test(m)).length).toBe(1);
  });

  it('lỗi 503 ⇒ rollback nút và thẻ bài', async () => {
    server.use(http.put('*/api/v1/lessons/:id/progress', () => problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận', {}, { 'Retry-After': '3' })));
    const user = userEvent.setup();
    renderRoutes(routes, [`/lessons/${FREE_N5}?level=N5`]);
    const dialog = await screen.findByRole('dialog', { name: /Bài 12: So sánh hơn/ });
    await user.click(await within(dialog).findByRole('button', { name: /Đánh dấu hoàn thành/ }));
    await waitFor(() => expect(toasts().some((m) => /chưa lưu/.test(m))).toBe(true));
    expect(await within(dialog).findByRole('button', { name: /Đánh dấu hoàn thành \(\+50 XP\)/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('Đã hoàn thành')).not.toBeInTheDocument();
  });
});

describe('Bước 4 — header & mục tiêu hôm nay', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('streak + XP trên header; DailyGoalCard từ /me/stats; đổi mục tiêu gọi PATCH /me/settings', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByLabelText('Chuỗi học 0 ngày')).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'Mục tiêu hôm nay' });
    expect(within(card).getByRole('progressbar', { name: 'Thẻ đã ôn' })).toHaveAttribute('aria-valuemax', '20');
    expect(within(card).getByTestId('total-xp')).toHaveTextContent('0');
    await user.selectOptions(within(card).getByLabelText('Mục tiêu thẻ / ngày'), '30');
    await waitFor(() => expect(within(card).getByRole('progressbar', { name: 'Thẻ đã ôn' })).toHaveAttribute('aria-valuemax', '30'));
    await user.click(screen.getByLabelText('Chuỗi học 0 ngày'));
    expect(toasts().some((m) => /bắt đầu chuỗi/.test(m))).toBe(true);
  });

  it('stats lỗi ⇒ header không vỡ, thẻ mục tiêu báo lỗi nhẹ', async () => {
    server.use(http.get('*/api/v1/me/stats', () => HttpResponse.json({}, { status: 500 })));
    renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByText(/Chưa tải được mục tiêu hôm nay/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Chuỗi học/)).not.toBeInTheDocument();
  });
});
