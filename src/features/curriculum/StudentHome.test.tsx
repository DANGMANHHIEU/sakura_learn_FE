import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { problem } from '@/mocks/handlers';
import { buildSeedLessons, uuid } from '@/mocks/seed';
import { server } from '@/mocks/server';
import { renderRoutes, signInAs, STUDENT_ID } from '@/test/utils';
import { useToastStore } from '@/stores/useToastStore';
import { useUiStore } from '@/stores/useUiStore';

const FREE_N5 = uuid(101);
const PRO_N5 = uuid(102);
const PRO_USER_ID = uuid(3);

/** Ghi lại mọi request/response MSW trong một test: để khẳng định "không gọi chi tiết bài khóa" và "không lộ đáp án". */
function track() {
  const urls: string[] = [];
  const bodies: string[] = [];
  const onStart = ({ request }: { request: Request }) => { urls.push(`${request.method} ${new URL(request.url).pathname}`); };
  const onRes = async ({ response }: { response: Response }) => { bodies.push(await response.clone().text()); };
  server.events.on('request:start', onStart);
  server.events.on('response:mocked', onRes);
  return { urls, bodies, stop: () => { server.events.removeListener('request:start', onStart); server.events.removeListener('response:mocked', onRes); } };
}

const lessonsUrl = '*/api/v1/levels/:level/lessons';

describe('Màn hình học viên (Bước 3)', () => {
  beforeEach(() => { signInAs(STUDENT_ID); localStorage.clear(); });

  it('lộ trình: level/tab nằm trên URL; thẻ bài có locked/badge; đổi level đổi URL và nội dung', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByRole('heading', { name: /Bài 12: So sánh hơn/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bài 14: Xin phép/ })).toBeInTheDocument();
    expect(screen.getAllByText('Cần gói Pro')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Mở khóa Pro/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /JLPT N5/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /N3/ }));
    expect(router.state.location.search).toContain('level=N3');
    expect(await screen.findByRole('heading', { name: /Chuyên đề 12: Động từ trang trọng/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /JLPT N3/ })).toBeInTheDocument();
    expect(localStorage.getItem('sakura.level')).toBe('N3');           // chỉ là sở thích UI
  });

  it('tab có badge đếm và đi theo URL (?tab=flashcards)', async () => {
    const free = buildSeedLessons().filter((l) => l.level === 'N5' && l.accessTier === 'free').flatMap((l) => l.vocab).length;
    renderRoutes(routes, ['/?level=N5&tab=flashcards']);
    expect(await screen.findByText(new RegExp(`Thẻ 1 / ${free}$`))).toBeInTheDocument();
    const tab = screen.getByRole('tab', { name: /Flashcard/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(within(tab).getByText(String(free))).toBeInTheDocument());
  });

  it('bài Pro bị khóa: bấm KHÔNG gọi chi tiết bài; toast + mở /pricing giữ nguyên ?level', async () => {
    const t = track();
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, ['/?level=N5']);
    await user.click(await screen.findByRole('button', { name: /Mở khóa Pro/ }));
    expect(router.state.location.pathname).toBe('/pricing');
    expect(router.state.location.search).toBe('?level=N5');
    expect(await screen.findByRole('dialog', { name: /Nâng cấp Sakura Pro/ })).toBeInTheDocument();
    expect(useToastStore.getState().toasts.some((x) => /gói Pro/.test(x.message))).toBe(true);
    expect(t.urls.some((u) => u.includes(`/lessons/${PRO_N5}`))).toBe(false);
    t.stop();
  });

  it('bài mở: route modal /lessons/:id trên nền giữ nguyên; Đóng quay về "/" với cùng query', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, ['/?level=N5']);
    await user.click((await screen.findAllByRole('button', { name: /Vào học/ }))[0]!);
    expect(router.state.location.pathname).toBe(`/lessons/${FREE_N5}`);
    expect(router.state.location.search).toBe('?level=N5');
    const dialog = await screen.findByRole('dialog', { name: /Bài 12: So sánh hơn/ });
    expect(await within(dialog).findByText(/Từ vựng & Kanji/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Luyện Quiz bài này/ })).toHaveAttribute('href', expect.stringContaining('tab=grammar'));
    expect(screen.getByRole('tab', { name: /Lộ trình bài học/ })).toBeInTheDocument();     // nền vẫn còn
    await user.click(within(dialog).getAllByRole('button', { name: 'Đóng' })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toBe('?level=N5');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('F5 trên /lessons/:id mở lại đúng modal (vào thẳng URL)', async () => {
    renderRoutes(routes, [`/lessons/${FREE_N5}?level=N5`]);
    expect(await screen.findByRole('dialog', { name: /Bài 12: So sánh hơn/ })).toBeInTheDocument();
    expect(await screen.findByText('新幹線')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lộ trình bài học/ })).toBeInTheDocument();
  });

  it('403 LESSON_REQUIRES_PRO từ API ⇒ hiện paywall trong modal (không phải lỗi), không lộ nội dung', async () => {
    renderRoutes(routes, [`/lessons/${PRO_N5}?level=N5`]);
    const dialog = await screen.findByRole('dialog', { name: /thuộc gói Pro/ });
    expect(await within(dialog).findByRole('region', { name: /gói Pro/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Xem các gói Pro/ })).toHaveAttribute('href', expect.stringContaining('/pricing'));
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Từ vựng/)).not.toBeInTheDocument();
  });

  it('bài không tồn tại ⇒ thông báo 404 trong modal', async () => {
    renderRoutes(routes, [`/lessons/${uuid(999)}`]);
    expect(await screen.findByRole('dialog', { name: /Không tìm thấy bài học/ })).toBeInTheDocument();
  });

  it('X-Degraded ⇒ banner "Đang đồng bộ…" và dữ liệu suy giảm được lấy lại nhanh', async () => {
    server.use(http.get(lessonsUrl, () => HttpResponse.json([], { headers: { 'X-Degraded': 'billing,learning' } })));
    renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByText(/Đang đồng bộ gói\/tiến độ/)).toBeInTheDocument();
    expect(useUiStore.getState().degraded).toEqual(['billing', 'learning']);
    // các endpoint ghép KHÁC (flashcard badge) trả lời không suy giảm cũng không được xóa banner của danh sách bài
    await screen.findByRole('tab', { name: /Flashcard.*\d/ });
    expect(screen.getByText(/Đang đồng bộ gói\/tiến độ/)).toBeInTheDocument();
  });

  it('không có X-Degraded ⇒ không có banner', async () => {
    renderRoutes(routes, ['/?level=N5']);
    await screen.findByRole('heading', { name: /Bài 12: So sánh hơn/ });
    expect(screen.queryByText(/Đang đồng bộ/)).not.toBeInTheDocument();
  });

  it('503 DEPENDENCY_UNAVAILABLE ⇒ thông báo + toast + nút Thử lại (React Query tự thử lại 1 lần)', async () => {
    let calls = 0;
    server.use(http.get(lessonsUrl, () => {
      calls += 1;
      return calls <= 2 ? problem(503, 'DEPENDENCY_UNAVAILABLE', 'Dịch vụ bận', {}, { 'Retry-After': '5' })
                        : HttpResponse.json([]);
    }));
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5']);
    const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(alert).toHaveTextContent(/Hệ thống đang bận/);
    expect(calls).toBe(2);                                                    // 1 lần gọi + đúng 1 lần retry
    expect(useToastStore.getState().toasts.some((x) => /Hệ thống đang bận/.test(x.message))).toBe(true);
    await user.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(/Chưa có bài học nào được xuất bản ở cấp độ N5/)).toBeInTheDocument();
  });

  it('429 RATE_LIMITED ⇒ khóa nút Thử lại trong thời gian Retry-After', async () => {
    server.use(http.get(lessonsUrl, () => problem(429, 'RATE_LIMITED', 'Quá nhanh', {}, { 'Retry-After': '30' })));
    renderRoutes(routes, ['/?level=N5']);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Thử lại sau 30 giây/);
    expect(within(alert).getByRole('button', { name: /Thử lại sau 30s/ })).toBeDisabled();
  });

  it('tab Ngữ pháp: bài Pro ⇒ paywall và KHÔNG tải chi tiết; bài Free ⇒ ngữ pháp + quiz, không có đáp án trên mạng TRƯỚC khi chấm', async () => {
    const t = track();
    const user = userEvent.setup();
    renderRoutes(routes, ['/?level=N5&tab=grammar']);
    const select = await screen.findByLabelText('Chọn bài học');
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      expect.stringContaining('🎁 [Free]'), expect.stringContaining('🔒 [Pro]'),
    ]);
    expect(await screen.findByRole('region', { name: 'Mini Quiz' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Mini Quiz' })).getAllByRole('button')).toHaveLength(4);   // Bước 4: chọn được, chấm thật
    expect(screen.getByText('Mẫu ngữ pháp 1')).toBeInTheDocument();

    await user.selectOptions(select, PRO_N5);
    expect(await screen.findByRole('region', { name: /gói Pro/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Mini Quiz' })).not.toBeInTheDocument();
    expect(t.urls.some((u) => u.includes(`/lessons/${PRO_N5}`))).toBe(false);
    expect(t.bodies.join('\n')).not.toMatch(/correctIndex|explanation/);        // FE.md D5: mạng không có đáp án
    t.stop();
  });

  it('Free thấy TrialBanner; Pro không thấy và mọi bài mở khóa', async () => {
    const { unmount } = renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByRole('region', { name: 'Học thử miễn phí' })).toBeInTheDocument();
    unmount();
    act(() => signInAs(PRO_USER_ID));
    renderRoutes(routes, ['/?level=N5']);
    expect(await screen.findByText(/Hội viên Pro/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Học thử miễn phí' })).not.toBeInTheDocument();
    expect(screen.queryByText('Cần gói Pro')).not.toBeInTheDocument();
  });
});
