import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { mockDb } from '@/mocks/db';
import { problem } from '@/mocks/handlers';
import { uuid } from '@/mocks/seed';
import { server } from '@/mocks/server';
import { useToastStore } from '@/stores/useToastStore';
import { ADMIN_ID, renderRoutes, signInAs } from '@/test/utils';

async function openPage(path = '/admin/lessons') {
  signInAs(ADMIN_ID);
  const utils = renderRoutes(routes, [path]);
  await screen.findByRole('heading', { name: /Quản lý Giáo trình/ }, { timeout: 4000 });
  await screen.findByRole('table', {}, { timeout: 4000 });
  return utils;
}
const rowOf = (title: RegExp) => screen.getByText(title).closest('tr')!;

describe('AdminLessonsPage (Bước 6)', () => {
  it('KPI từ /admin/stats, bảng dùng firstGrammar + số mẫu/từ, không có nút "Dữ liệu mẫu"', async () => {
    await openPage();
    const kpi = document.querySelector('dl[aria-label="Thống kê"]')!;
    await waitFor(() => expect(within(kpi as HTMLElement).getByText('Tổng số bài').nextElementSibling).toHaveTextContent('7'));
    expect(within(kpi as HTMLElement).getByText('Đang xuất bản').nextElementSibling).toHaveTextContent('7');
    expect(within(kpi as HTMLElement).getByText('Bài nháp').nextElementSibling).toHaveTextContent('0');
    const r = rowOf(/Chuyên đề 12/);
    expect(r).toHaveTextContent('～を行う');
    expect(r).toHaveTextContent('1 mẫu ngữ pháp • 2 từ vựng');
    expect(screen.queryByText(/Dữ liệu mẫu/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Đăng bài học mới/ })).toHaveAttribute('href', expect.stringContaining('/admin/lessons/new'));
    expect(screen.getByRole('button', { name: /Xuất JSON/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nhập JSON/ })).toBeInTheDocument();
  });

  it('tìm kiếm: debounce 300 ms — gõ nhanh chỉ gửi MỘT request, lọc ở BE không phân biệt dấu', async () => {
    const urls: string[] = [];
    const on = ({ request }: { request: Request }) => { if (request.url.includes('/admin/lessons?')) urls.push(request.url); };
    server.events.on('request:start', on);
    const user = userEvent.setup();
    await openPage();
    urls.length = 0;
    await user.type(screen.getByLabelText('Tìm bài học'), 'dong tu');
    expect(urls.filter((u) => u.includes('q=')).length).toBe(0);                      // chưa hết 300 ms
    await waitFor(() => expect(urls.some((u) => u.includes('q=dong+tu'))).toBe(true));
    await waitFor(() => expect(screen.queryByText(/Bài 12: So sánh/)).not.toBeInTheDocument());
    expect(screen.getByText(/Bài 29/)).toBeInTheDocument();                           // skill "Động từ thể て" (không phân biệt dấu)
    expect(screen.getByText(/Chuyên đề 12/)).toBeInTheDocument();                     // tiêu đề "Động từ trang trọng"
    expect(urls.filter((u) => u.includes('q=')).length).toBe(1);
    server.events.removeListener('request:start', on);
  });

  it('lọc cấp độ / trạng thái nằm trên URL', async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    await user.click(screen.getByRole('button', { name: 'N3' }));
    await waitFor(() => expect(router.state.location.search).toContain('level=N3'));
    await waitFor(() => expect(screen.queryByText(/Bài 12: So sánh/)).not.toBeInTheDocument());
    expect(screen.getByText(/Chuyên đề 12/)).toBeInTheDocument();
    mockDb.lessons.find((l) => l.id === uuid(104))!.status = 'draft';
    await user.selectOptions(screen.getByLabelText('Lọc theo trạng thái'), 'draft');
    await waitFor(() => expect(router.state.location.search).toContain('status=draft'));
    await waitFor(() => expect(screen.queryByText(/Chuyên đề 14/)).not.toBeInTheDocument());
    expect(screen.getByText(/Chuyên đề 12/)).toBeInTheDocument();
  });

  it('đổi nhanh trạng thái: optimistic ngay, BE từ chối (422) ⇒ hoàn tác + thông báo', async () => {
    server.use(http.patch('*/api/v1/admin/lessons/:id', async () => {
      await delay(80);
      return problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'vocab', message: 'Cần ít nhất 1 từ vựng để xuất bản' }] });
    }));
    const user = userEvent.setup();
    await openPage();
    const r = rowOf(/Bài 12: So sánh/);
    await user.click(within(r).getByRole('button', { name: /Trạng thái: Đã xuất bản/ }));
    expect(await within(r).findByRole('button', { name: /Trạng thái: Bản nháp/ })).toBeInTheDocument();     // optimistic
    await waitFor(() => expect(within(rowOf(/Bài 12: So sánh/)).getByRole('button', { name: /Trạng thái: Đã xuất bản/ })).toBeInTheDocument());   // rollback
    expect(useToastStore.getState().toasts.some((t) => t.message.includes('Cần ít nhất 1 từ vựng'))).toBe(true);
    expect(mockDb.lessons.find((l) => l.id === uuid(101))!.status).toBe('published');
  });

  it('đổi nhanh gói Free↔Pro gọi PATCH đúng MỘT trường', async () => {
    const bodies: unknown[] = [];
    server.events.on('request:start', async ({ request }) => { if (request.method === 'PATCH') bodies.push(await request.clone().json()); });
    const user = userEvent.setup();
    await openPage();
    await user.click(within(rowOf(/Bài 12: So sánh/)).getByRole('button', { name: /Gói: Học thử Free/ }));
    await waitFor(() => expect(mockDb.lessons.find((l) => l.id === uuid(101))!.accessTier).toBe('pro'));
    expect(bodies).toEqual([{ accessTier: 'pro' }]);
    await waitFor(() => expect(within(rowOf(/Bài 12: So sánh/)).getByText(/Gói Pro/)).toBeInTheDocument());
  });

  it('sắp xếp: chọn một cấp ⇒ nút ▲▼; đổi chỗ gửi ĐỦ orderedIds của cấp; lỗi ⇒ hoàn tác', async () => {
    const calls: { level: string; orderedIds: string[] }[] = [];
    server.events.on('request:start', async ({ request }) => { if (request.method === 'PUT' && request.url.endsWith('/admin/lessons/reorder')) calls.push(await request.clone().json()); });
    const user = userEvent.setup();
    await openPage('/admin/lessons?level=N5');
    expect(screen.getAllByRole('button', { name: /lên$/ }).length).toBeGreaterThan(0);
    const titles = () => screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td:nth-child(2) > div')?.textContent ?? '');
    expect(titles()[0]).toMatch(/Bài 12/);
    await user.click(screen.getByRole('button', { name: /Chuyển bài Bài 12.* xuống/ }));
    await waitFor(() => expect(titles()[0]).toMatch(/Bài 14/));
    expect(calls).toEqual([{ level: 'N5', orderedIds: [uuid(102), uuid(101)] }]);
    expect(mockDb.lessons.find((l) => l.id === uuid(102))!.sortOrder).toBe(1);

    server.use(http.put('*/api/v1/admin/lessons/reorder', () => problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [{ field: 'orderedIds', message: 'Phải đủ và đúng tập bài' }] })));
    await user.click(screen.getByRole('button', { name: /Chuyển bài Bài 14.* xuống/ }));
    await waitFor(() => expect(useToastStore.getState().toasts.some((t) => t.message.includes('Phải đủ và đúng tập bài'))).toBe(true));
    await waitFor(() => expect(titles()[0]).toMatch(/Bài 14/));     // hoàn tác về thứ tự trước đó
  });

  it('không có nút ▲▼ khi xem "Tất cả" hoặc có tìm kiếm/lọc (BE đòi đủ tập bài của cấp)', async () => {
    const user = userEvent.setup();
    await openPage();
    expect(screen.queryByRole('button', { name: /lên$/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'N5' }));
    await screen.findAllByRole('button', { name: /lên$/ });
    await user.selectOptions(screen.getByLabelText('Lọc theo trạng thái'), 'published');
    await waitFor(() => expect(screen.queryByRole('button', { name: /lên$/ })).not.toBeInTheDocument());
  });

  it('xóa luôn qua ConfirmDialog; Hủy không xóa; xác nhận ⇒ DELETE và dòng biến mất', async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: /Xóa bài Bài 12/ }));
    let dlg = await screen.findByRole('dialog', { name: 'Xóa bài học' });
    expect(dlg).toHaveTextContent('Không thể hoàn tác');
    await user.click(within(dlg).getByRole('button', { name: 'Hủy' }));
    expect(mockDb.lessons.some((l) => l.id === uuid(101))).toBe(true);
    await user.click(screen.getByRole('button', { name: /Xóa bài Bài 12/ }));
    dlg = await screen.findByRole('dialog', { name: 'Xóa bài học' });
    await user.click(within(dlg).getByRole('button', { name: 'Xóa' }));
    await waitFor(() => expect(screen.queryByText(/Bài 12: So sánh/)).not.toBeInTheDocument());
    expect(mockDb.lessons.some((l) => l.id === uuid(101))).toBe(false);
  });

  it('phân trang khi > 20 bài; lỗi tải ⇒ khối lỗi có nút Thử lại', async () => {
    const user = userEvent.setup();
    for (let i = 0; i < 20; i++) mockDb.lessons.push({ ...structuredClone(mockDb.lessons[0]!), id: uuid(5000 + i), title: `Bài phụ ${i}`, sortOrder: 100 + i });
    await openPage();
    expect(await screen.findByText(/Trang 1 \/ 2/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(await screen.findByText(/Trang 2 \/ 2/)).toBeInTheDocument();
  });

  it('503 khi tải danh sách ⇒ panel lỗi + Thử lại', async () => {
    let fail = true;
    server.use(http.get('*/api/v1/admin/lessons', () => (fail ? problem(503, 'DEPENDENCY_UNAVAILABLE', 'Bận', {}, { 'Retry-After': '1' }) : HttpResponse.json({ content: [], page: 0, size: 20, totalElements: 0 }))));
    signInAs(ADMIN_ID);
    renderRoutes(routes, ['/admin/lessons']);
    const retry = await screen.findByRole('button', { name: /Thử lại/ }, { timeout: 4000 });
    fail = false;
    await userEvent.setup().click(retry);
    expect(await screen.findByText(/Không có bài học nào khớp/)).toBeInTheDocument();
  });

  it('/admin ⇒ chuyển tới /admin/lessons; /admin/lessons/new mở form dạng route modal ngay trên trang nền', { timeout: 30_000 }, async () => {
    signInAs(ADMIN_ID);
    const { router } = renderRoutes(routes, ['/admin']);
    await screen.findByRole('heading', { name: /Quản lý Giáo trình/ }, { timeout: 10_000 });   // chunk lazy: rộng timeout khi máy bận
    expect(router.state.location.pathname).toBe('/admin/lessons');
    await userEvent.setup().click(screen.getByRole('link', { name: /Đăng bài học mới/ }));
    // Modal có thể được gắn lại khi chunk lazy tải xong ⇒ kiểm bằng waitFor (không giữ tham chiếu phần tử có thể đã bị gỡ)
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Đăng bài học mới' })).toBeInTheDocument(), { timeout: 10_000 });
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument(), { timeout: 10_000 });                     // trang nền vẫn còn phía sau
  });
});
