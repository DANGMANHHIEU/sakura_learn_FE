import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/admin';
import { ApiError } from '@/api/errors';
import { runImport } from '@/mocks/adminLogic';
import { mockDb } from '@/mocks/db';
import { useToastStore } from '@/stores/useToastStore';
import { ADMIN_ID, renderRoutes, signInAs } from '@/test/utils';
import type { ImportMode } from '@/types/admin';
import { ImportExportMenu } from './ImportExportMenu';

const readText = (f: File) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsText(f); });

/** Thay lớp truyền tải (multipart) bằng logic "server" giả; MSW đã có test multipart thật riêng (handlers). */
function fakeImport() {
  return vi.spyOn(adminApi, 'importJson').mockImplementation(async (file: File, mode: ImportMode, dryRun: boolean) => {
    let parsed: unknown;
    try { parsed = JSON.parse(await readText(file)); } catch { throw new ApiError({ title: 'x', status: 422, code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'file', message: 'Tệp JSON không hợp lệ hoặc vượt giới hạn' }] }); }
    const { report, applied } = runImport(mockDb, parsed, mode, dryRun, new Date().toISOString());
    if (!dryRun && !applied) throw new ApiError({ title: 'x', status: 422, code: 'VALIDATION_FAILED', fieldErrors: report.errors.map((e) => ({ field: e.path, message: e.message })) });
    return report;
  });
}

function render() {
  signInAs(ADMIN_ID);
  return renderRoutes([{ path: '/', element: <ImportExportMenu /> }], ['/']);
}
const jsonFile = (obj: unknown, name = 'c.json') => new File([JSON.stringify(obj)], name, { type: 'application/json' });
const validLesson = (title: string) => ({
  level: 'N5', skill: { name: 'Kỹ năng nhập' }, title, description: 'd', durationMinutes: 10, accessTier: 'free', status: 'published',
  vocab: [{ kanji: '語', furigana: 'ご', meaning: 'từ' }], grammars: [{ pattern: 'p', structure: 's', meaning: 'm' }],
  quizzes: [{ question: 'q', options: ['a', 'b', 'c', 'd'], correctIndex: 1 }],
});
const existing = () => ({ ...structuredClone(mockDb.lessons[0]!), skill: { name: mockDb.lessons[0]!.skill.name } });
const input = () => screen.getByLabelText('Chọn tệp JSON để nhập');

afterEach(() => vi.restoreAllMocks());

describe('ImportExportMenu (Bước 6, FE.md §10.4)', () => {
  it('dryRun có lỗi ⇒ hiện lỗi theo đường dẫn, nút Áp dụng bị vô hiệu, không bao giờ gọi áp dụng', async () => {
    const spy = fakeImport();
    const user = userEvent.setup();
    render();
    const bad = { ...validLesson('Lỗi'), level: 'N9', title: '', quizzes: [{ question: 'q', options: ['a', 'b'], correctIndex: 1 }] };
    await user.upload(input(), jsonFile({ lessons: [validLesson('Tốt'), bad] }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/không thể áp dụng/);
    for (const p of ['lessons[1].level', 'lessons[1].title', 'lessons[1].quizzes[0].options']) expect(within(alert).getByText(p)).toBeInTheDocument();
    expect(within(alert).queryByText(/^lessons\[0\]/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeDisabled();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![2]).toBe(true);                         // chỉ dryRun
    expect(mockDb.lessons.length).toBe(7);
  });

  it('tệp hợp lệ (Gộp) ⇒ xem trước → ConfirmDialog ghi rõ số bài → áp dụng dryRun=false', async () => {
    const spy = fakeImport();
    const user = userEvent.setup();
    render();
    await user.upload(input(), jsonFile({ lessons: [existing(), validLesson('Bài nhập mới')] }));
    const preview = await screen.findByRole('region', { name: 'Kết quả chạy thử' });
    expect(within(preview).getByText('Sẽ tạo').nextElementSibling).toHaveTextContent('1');
    expect(within(preview).getByText('Sẽ cập nhật').nextElementSibling).toHaveTextContent('1');
    expect(within(preview).getByText('Sẽ xóa mềm').nextElementSibling).toHaveTextContent('0');
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    const dlg = await screen.findByRole('dialog', { name: 'Áp dụng nhập giáo trình?' });
    expect(dlg).toHaveTextContent(/Gộp.*tạo 1 bài, cập nhật 1 bài/);
    expect(mockDb.lessons.length).toBe(7);                             // chưa ghi gì
    await user.click(within(dlg).getByRole('button', { name: 'Áp dụng' }));
    await waitFor(() => expect(mockDb.lessons.length).toBe(8));
    expect(spy.mock.calls.at(-1)![2]).toBe(false);
    expect(spy.mock.calls.at(-1)![1]).toBe('merge');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(useToastStore.getState().toasts.some((t) => t.message.includes('Đã nhập'))).toBe(true);
  });

  it('chế độ Thay thế: chạy thử lại và ConfirmDialog nêu rõ số bài sẽ bị xóa mềm', async () => {
    const spy = fakeImport();
    const user = userEvent.setup();
    render();
    await user.upload(input(), jsonFile({ lessons: [existing()] }));
    await screen.findByRole('region', { name: 'Kết quả chạy thử' });
    await user.click(screen.getByRole('radio', { name: /Thay thế toàn bộ/ }));
    await waitFor(() => expect(spy.mock.calls.at(-1)![1]).toBe('replace'));
    const preview = await screen.findByRole('region', { name: 'Kết quả chạy thử' });
    await waitFor(() => expect(within(preview).getByText('Sẽ xóa mềm').nextElementSibling).toHaveTextContent('6'));
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    const dlg = await screen.findByRole('dialog', { name: 'Áp dụng nhập giáo trình?' });
    expect(dlg).toHaveTextContent(/xóa mềm 6 bài/);
    await user.click(within(dlg).getByRole('button', { name: 'Áp dụng' }));
    await waitFor(() => expect(mockDb.lessons.length).toBe(1));
  });

  it('áp dụng thật bị BE từ chối (422) ⇒ hiện lỗi, đóng hộp xác nhận, vô hiệu Áp dụng', async () => {
    const real = fakeImport();
    const user = userEvent.setup();
    render();
    await user.upload(input(), jsonFile({ lessons: [validLesson('Bài')] }));
    await screen.findByRole('region', { name: 'Kết quả chạy thử' });
    real.mockImplementation(async (_f, _m, dry) => {
      if (dry) return { toCreate: 1, toUpdate: 0, toSoftDelete: 0, errors: [] };
      throw new ApiError({ title: 'x', status: 422, code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'lessons[0].title', message: 'BE: trùng' }] });
    });
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Áp dụng nhập giáo trình?' })).getByRole('button', { name: 'Áp dụng' }));
    expect(await screen.findByText('BE: trùng')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Áp dụng nhập giáo trình?' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeDisabled();
  });

  it('tệp không phải JSON ⇒ báo lỗi, không cho áp dụng; tệp > 10 MB bị chặn ngay ở FE', async () => {
    fakeImport();
    const user = userEvent.setup();
    render();
    await user.upload(input(), new File(['không phải json'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByText('Tệp JSON không hợp lệ hoặc vượt giới hạn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    const big = new File(['{}'], 'big.json', { type: 'application/json' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    await user.upload(input(), big);
    expect(useToastStore.getState().toasts.some((t) => t.message.includes('10 MB'))).toBe(true);
    expect(screen.queryByRole('dialog', { name: 'Nhập giáo trình từ JSON' })).not.toBeInTheDocument();
  });

  it('Xuất JSON: fetch có Bearer rồi tải blob với tên tệp từ Content-Disposition', async () => {
    const created = vi.fn(() => 'blob:x');
    const revoked = vi.fn();
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });
    let name = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
    const exp = vi.spyOn(adminApi, 'exportJson').mockResolvedValue({ blob: new Blob(['{}']), filename: 'sakuralearn_curriculum_2026-11-23.json' });
    const user = userEvent.setup();
    render();
    await user.click(screen.getByRole('button', { name: /Xuất JSON/ }));
    await waitFor(() => expect(exp).toHaveBeenCalled());
    await waitFor(() => expect(revoked).toHaveBeenCalled());
    expect(created).toHaveBeenCalledTimes(1);
    expect(name).toBe('sakuralearn_curriculum_2026-11-23.json');
  });
});
