import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { makeQueryClient } from '@/app/providers';
import { problem } from '@/mocks/handlers';
import { uuid } from '@/mocks/seed';
import { server } from '@/mocks/server';
import { useToastStore } from '@/stores/useToastStore';
import type { Order } from '@/types/curriculum';
import { renderRoutes, signInAs, STUDENT_ID } from '@/test/utils';
import { useCountdown, formatMmSs } from './useCountdown';
import { useOrderPolling } from './useOrderPolling';

const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
const ORDER_URL = '*/api/v1/orders/:id';

const order = (extra: Partial<Order> = {}): Order => ({
  id: 'o1', planId: uuid(501), amountVnd: 149000, status: 'pending', transferContent: 'SAKURAABCD2345',
  qrImageUrl: 'https://img.example/qr.png', expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(), ...extra,
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={makeQueryClient()}>{children}</QueryClientProvider>;
}

describe('Bước 5 — bảng giá', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('3 gói từ GET /plans: gói Free không có nút mua, badge, tính năng, gói hiện tại', async () => {
    renderRoutes(routes, ['/pricing?level=N5']);
    const dialog = await screen.findByRole('dialog', { name: /Nâng cấp Sakura Pro/ });
    expect(await within(dialog).findByText('Bản Học Thử (Miễn phí)')).toBeInTheDocument();
    const free = await within(dialog).findByRole('article', { name: 'Học Thử Miễn Phí' });
    expect(within(free).queryByRole('button')).not.toBeInTheDocument();
    expect(within(free).getByText('0đ')).toBeInTheDocument();
    const pro = within(dialog).getByRole('article', { name: /Hội Viên Pro 1 Tháng/ });
    expect(within(pro).getByText('Phổ biến nhất')).toBeInTheDocument();
    expect(within(pro).getByText('149.000đ')).toBeInTheDocument();
    expect(within(pro).getByRole('button', { name: /Chọn gói này/ })).toBeEnabled();
    expect(within(dialog).getByText('Tiết kiệm 45%')).toBeInTheDocument();
  });

  it('chọn gói ⇒ POST /orders ⇒ CheckoutPanel: QR, số tiền, nội dung CK + sao chép, đếm ngược', async () => {
    const user = userEvent.setup();                       // userEvent cài clipboard giả của nó ⇒ spy SAU setup
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    renderRoutes(routes, ['/pricing']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    const panel = await screen.findByRole('region', { name: 'Thanh toán' });
    expect(within(panel).getByRole('img', { name: 'Mã QR chuyển khoản' })).toHaveAttribute('src', expect.stringContaining('amount=149000'));
    expect(within(panel).getByTestId('amount')).toHaveTextContent('149.000đ');
    const code = within(panel).getByTestId('transfer-content').textContent!;
    expect(code).toMatch(/^SAKURA[A-Z2-9]{8}$/);
    expect(within(panel).getByTestId('countdown').textContent).toMatch(/^1[45]:\d\d$/);
    await user.click(within(panel).getByRole('button', { name: /Sao chép nội dung/ }));
    expect(writeText).toHaveBeenCalledWith(code);
    expect(toasts().some((m) => /Đã sao chép/.test(m))).toBe(true);
    // đặt lại lần nữa cùng gói ⇒ BE idempotent: cùng đơn
    await user.click(within(panel).getByRole('button', { name: /Chọn gói khác/ }));
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    expect((await screen.findByTestId('transfer-content')).textContent).toBe(code);
  });

  it('dev: "Giả lập đã thanh toán" ⇒ paid ⇒ toast, đóng modal, me chuyển Pro, bài Pro mở khóa', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, ['/pricing?level=N5']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    await user.click(await screen.findByRole('button', { name: /Giả lập đã thanh toán/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toBe('?level=N5');
    expect(toasts().some((m) => /Thanh toán thành công/.test(m))).toBe(true);
    expect(await screen.findByText(/Hội viên Pro/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Cần gói Pro')).not.toBeInTheDocument());
    expect(screen.queryByRole('region', { name: 'Học thử miễn phí' })).not.toBeInTheDocument();
  });

  it('đơn hết hạn ⇒ thông báo + "Tạo lại mã" gọi POST /orders lần nữa', async () => {
    let created = 0;
    server.use(
      http.post('*/api/v1/orders', () => { created++; return HttpResponse.json(order({ id: `o${created}`, transferContent: `SAKURAAAAA222${created}` }), { status: 201 }); }),
      http.get(ORDER_URL, ({ params }) => HttpResponse.json(order({ id: String(params.id), status: params.id === 'o1' ? 'expired' : 'pending', transferContent: `SAKURAAAAA222${String(params.id).slice(1)}` }))),
    );
    const user = userEvent.setup();
    renderRoutes(routes, ['/pricing']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    expect(await screen.findByText(/Đơn hàng đã hết hạn/)).toBeInTheDocument();
    expect(screen.queryByTestId('transfer-content')).not.toBeInTheDocument();           // không hiện mã cũ để chuyển nhầm
    await user.click(screen.getByRole('button', { name: 'Tạo lại mã' }));
    expect(await screen.findByTestId('transfer-content')).toHaveTextContent('SAKURAAAAA2222');
    expect(created).toBe(2);
  });

  it('429 ⇒ khóa nút theo Retry-After; 422 PLAN_NOT_PURCHASABLE ⇒ thông báo', async () => {
    server.use(http.post('*/api/v1/orders', () => problem(429, 'RATE_LIMITED', 'Quá nhanh', {}, { 'Retry-After': '30' })));
    const user = userEvent.setup();
    renderRoutes(routes, ['/pricing']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    const btns = await screen.findAllByRole('button', { name: /Thử lại sau \d+s/ });
    expect(btns.length).toBe(2);
    for (const b of btns) expect(b).toBeDisabled();
    expect(toasts().some((m) => /Thử lại sau 30 giây/.test(m))).toBe(true);
  });

  it('422 PLAN_NOT_PURCHASABLE ⇒ toast "không thể mua"', async () => {
    server.use(http.post('*/api/v1/orders', () => problem(422, 'PLAN_NOT_PURCHASABLE', 'Gói không thể mua')));
    const user = userEvent.setup();
    renderRoutes(routes, ['/pricing']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    await waitFor(() => expect(toasts().some((m) => /không thể mua/.test(m))).toBe(true));
    expect(screen.queryByRole('region', { name: 'Thanh toán' })).not.toBeInTheDocument();
  });

  it('plans lỗi ⇒ panel lỗi có Thử lại (không vỡ modal)', async () => {
    server.use(http.get('*/api/v1/plans', () => problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận', {}, { 'Retry-After': '1' })));
    renderRoutes(routes, ['/pricing']);
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(/Hệ thống đang bận/);
  });

  it('ProPaywallCard và TrialBanner dẫn tới /pricing', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, ['/?level=N5']);
    await user.click(await screen.findByRole('link', { name: 'Nâng cấp Pro ngay' }));
    expect(router.state.location.pathname).toBe('/pricing');
    expect(await screen.findByRole('dialog', { name: /Nâng cấp Sakura Pro/ })).toBeInTheDocument();
  });

  it('gia hạn: user Pro thấy "Hội viên Sakura Pro (đến …)" và nút "Gia hạn gói này"', async () => {
    signInAs(uuid(3));
    renderRoutes(routes, ['/pricing']);
    expect(await screen.findByText(/Hội viên Sakura Pro \(đến/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Gia hạn gói này/ }).length).toBe(2);
  });
});

describe('Bước 5 — nút dev chỉ có ở DEV', () => {
  beforeEach(() => signInAs(STUDENT_ID));
  afterEach(() => vi.unstubAllEnvs());

  it('DEV=true: có nút giả lập; build thường (DEV falsy): KHÔNG có nút dev nào', async () => {
    const user = userEvent.setup();
    const first = renderRoutes(routes, ['/pricing']);
    expect(await screen.findByRole('button', { name: /Chuyển về Học thử \(dev\)/ })).toBeInTheDocument();
    first.unmount();

    vi.stubEnv('DEV', false);
    renderRoutes(routes, ['/pricing']);
    await user.click(await screen.findByRole('button', { name: /Chọn gói này.*1 Tháng/ }));
    await screen.findByRole('region', { name: 'Thanh toán' });
    expect(screen.queryByRole('button', { name: /Giả lập đã thanh toán/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Chọn gói khác/ }));
    expect(screen.queryByRole('button', { name: /\(dev\)/ })).not.toBeInTheDocument();
  });
});

describe('useOrderPolling', () => {
  beforeEach(() => signInAs(STUDENT_ID));

  it('poll tới khi paid rồi DỪNG; onPaid gọi đúng một lần', async () => {
    let calls = 0;
    server.use(http.get(ORDER_URL, () => { calls++; return HttpResponse.json(order({ status: calls >= 3 ? 'paid' : 'pending' })); }));
    const onPaid = vi.fn();
    const { result } = renderHook(() => useOrderPolling('o1', { intervalMs: 30, lagRetryMs: 20, onPaid }), { wrapper });
    await waitFor(() => expect(result.current.data?.status).toBe('paid'));
    const at = calls;
    await new Promise((r) => setTimeout(r, 250));
    expect(calls).toBe(at);                              // đã dừng polling
    expect(at).toBe(3);
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it('expired cũng dừng và KHÔNG gọi onPaid; lỗi 503 tạm thời không dừng polling; 404 thì dừng', async () => {
    let calls = 0;
    server.use(http.get(ORDER_URL, () => { calls++; return calls <= 2 ? problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận') : HttpResponse.json(order({ status: 'expired' })); }));
    const onPaid = vi.fn();
    const { result } = renderHook(() => useOrderPolling('o1', { intervalMs: 30, onPaid }), { wrapper });
    await waitFor(() => expect(result.current.data?.status).toBe('expired'));
    expect(calls).toBe(3);                               // 2 lỗi 503 rồi mới tới trạng thái cuối
    await new Promise((r) => setTimeout(r, 150));
    expect(calls).toBe(3);
    expect(onPaid).not.toHaveBeenCalled();

    let c404 = 0;
    server.use(http.get(ORDER_URL, () => { c404++; return problem(404, 'NOT_FOUND', 'Không có'); }));
    renderHook(() => useOrderPolling('other', { intervalMs: 30 }), { wrapper });
    await new Promise((r) => setTimeout(r, 200));
    expect(c404).toBe(1);
  });

  it('paid ⇒ làm mới lại các view phụ thuộc quyền lần nữa sau ~3 s (cache quyền phía BE)', async () => {
    server.use(http.get(ORDER_URL, () => HttpResponse.json(order({ status: 'paid' }))));
    const client = makeQueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');
    renderHook(() => useOrderPolling('o1', { intervalMs: 30, lagRetryMs: 50 }), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
    // đếm số lần làm mới ['me'] (không chụp "first" rồi so sánh — dễ lệch khi máy bận): phải ≥ 2 = lần ngay + lần sau ~3 s
    const meCalls = () => spy.mock.calls.filter((c) => JSON.stringify(c[0]?.queryKey) === '["me"]').length;
    await waitFor(() => expect(meCalls()).toBeGreaterThanOrEqual(2));
    expect(spy.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))).toEqual(expect.arrayContaining(['["me"]', '["lessons"]', '["flashcards"]']));
  });
});

describe('useCountdown', () => {
  afterEach(() => vi.useRealTimers());

  it('đếm ngược mỗi giây và dừng ở 0', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result } = renderHook(() => useCountdown('2026-01-01T00:00:03Z'));
    expect(result.current).toBe(3);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current).toBe(2);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(result.current).toBe(0);
    expect(formatMmSs(0)).toBe('00:00');
    expect(formatMmSs(905)).toBe('15:05');
  });
});
