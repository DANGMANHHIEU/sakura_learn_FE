import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { mockDb } from '@/mocks/db';
import { problem } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { uuid } from '@/mocks/seed';
import { ADMIN_ID, renderRoutes, signInAs } from '@/test/utils';
import { useToastStore } from '@/stores/useToastStore';

const FREE_N3 = uuid(104);
type U = ReturnType<typeof userEvent.setup>;

async function openForm(path: string) {
  signInAs(ADMIN_ID);
  const utils = renderRoutes(routes, [path]);
  const form = await screen.findByRole('form', { name: 'Form bài học' }, { timeout: 4000 });
  await waitFor(() => expect((screen.getByLabelText('Kỹ năng') as HTMLSelectElement).value).not.toBe(''));
  return { ...utils, form };
}

async function fillMinimal(user: U, title: string) {
  await user.type(screen.getByLabelText('Tiêu đề *'), title);
  await user.type(screen.getByLabelText('Mô tả *'), 'Mô tả bài mới');
  await user.type(screen.getByLabelText('Kanji *'), '勉強');
  await user.type(screen.getByLabelText('Hiragana *'), 'べんきょう');
  await user.type(screen.getByLabelText('Nghĩa *'), 'Học tập');
  await user.type(screen.getByLabelText('Mẫu cấu trúc *'), '～てから');
  await user.type(screen.getByLabelText('Cách chia *'), 'V-て + から');
  await user.type(screen.getByLabelText('Ý nghĩa *'), 'Sau khi');
  await user.type(screen.getByLabelText('Câu hỏi *'), 'Câu một?');
  for (const [L, t] of [['A', 'một'], ['B', 'hai'], ['C', 'ba'], ['D', 'bốn']] as const) await user.type(screen.getByLabelText(`Đáp án ${L}`), t);
}

describe('LessonFormModal (Bước 6)', () => {
  it('Enter trong ô nhập KHÔNG submit; chỉ nút Lưu mới gửi', async () => {
    const posts = vi.fn();
    server.use(http.post('*/api/v1/admin/lessons', () => { posts(); return HttpResponse.json({}, { status: 201 }); }));
    const user = userEvent.setup();
    await openForm('/admin/lessons/new');
    await fillMinimal(user, 'Bài thử Enter{Enter}');
    await user.type(screen.getByLabelText('Mô tả *'), '{Enter}thêm dòng');            // Enter trong textarea chỉ xuống dòng
    expect(posts).not.toHaveBeenCalled();
    expect(screen.getByRole('form', { name: 'Form bài học' })).toBeInTheDocument();     // form vẫn mở
    expect((screen.getByLabelText('Tiêu đề *') as HTMLInputElement).value).toBe('Bài thử Enter');
  });

  it('Lưu khi thiếu dữ liệu ⇒ Zod báo lỗi từng ô, KHÔNG gọi BE; xuất bản cần ≥1 mỗi mục', async () => {
    const posts = vi.fn();
    server.use(http.post('*/api/v1/admin/lessons', () => { posts(); return HttpResponse.json({}, { status: 201 }); }));
    const user = userEvent.setup();
    await openForm('/admin/lessons/new');
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    expect((await screen.findAllByText('Không được rỗng')).length).toBeGreaterThan(1);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(3);
    expect(posts).not.toHaveBeenCalled();
    // xóa hết dòng con rồi xuất bản ⇒ lỗi cấp mục; lưu NHÁP thì được phép thiếu (chỉ còn lỗi ở các ô bắt buộc)
    await user.click(screen.getByRole('button', { name: 'Xóa từ vựng 1' }));
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    expect(await screen.findByText('Cần ít nhất 1 từ vựng để xuất bản')).toBeInTheDocument();
  });

  it('422 của BE: fieldErrors theo đường dẫn JSON được gán vào đúng ô; lỗi cấp mục hiện ở đầu mục', async () => {
    server.use(http.post('*/api/v1/admin/lessons', () => problem(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fieldErrors: [
      { field: 'title', message: 'BE: tiêu đề sai' },
      { field: 'vocab[0].kanji', message: 'BE: kanji sai' },
      { field: 'quizzes[0].options[2]', message: 'BE: đáp án C rỗng' },
      { field: 'quizzes[0].correctIndex', message: 'BE: đáp án đúng 0–3' },
      { field: 'grammars', message: 'BE: cần ngữ pháp' },
    ] })));
    const user = userEvent.setup();
    await openForm('/admin/lessons/new');
    await fillMinimal(user, 'Bài lỗi BE');
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    expect(await screen.findByText('BE: tiêu đề sai')).toBeInTheDocument();
    expect(screen.getByText('BE: kanji sai')).toBeInTheDocument();
    expect(screen.getByText('BE: đáp án C rỗng')).toBeInTheDocument();
    expect(screen.getByText('BE: đáp án đúng 0–3')).toBeInTheDocument();
    expect(screen.getByText('BE: cần ngữ pháp')).toBeInTheDocument();
    expect(screen.getByLabelText('Kanji *')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('form', { name: 'Form bài học' })).toBeInTheDocument();       // form không đóng
  });

  it('tạo bài mới: id dòng con do FE sinh, "+ Phân loại khác…" tạo skill mới rồi gửi skillId đó', async () => {
    const user = userEvent.setup();
    await openForm('/admin/lessons/new');
    await user.selectOptions(screen.getByLabelText('Kỹ năng'), '+ Phân loại khác…');
    await user.type(screen.getByLabelText('Tên phân loại mới'), 'Kỹ năng mới tinh');
    await fillMinimal(user, 'Bài tạo mới');
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    await waitFor(() => expect(mockDb.lessons.some((l) => l.title === 'Bài tạo mới')).toBe(true));
    const l = mockDb.lessons.find((x) => x.title === 'Bài tạo mới')!;
    expect(l.skill.name).toBe('Kỹ năng mới tinh');
    expect(mockDb.skills.some((s) => s.name === 'Kỹ năng mới tinh')).toBe(true);
    expect(l.status).toBe('published');
    expect(l.vocab[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(l.version).toBe(0);
    expect(l.sortOrder).toBe(Math.max(...mockDb.lessons.filter((x) => x.level === l.level).map((x) => x.sortOrder)));   // vào CUỐI lộ trình cấp
  });

  it('sửa bài: giữ nguyên id dòng con và tip/romaji/hanViet/hint; gửi kèm version', async () => {
    const before = structuredClone(mockDb.lessons.find((l) => l.id === FREE_N3)!);
    const user = userEvent.setup();
    await openForm(`/admin/lessons/${FREE_N3}/edit`);
    await waitFor(() => expect((screen.getByLabelText('Tiêu đề *') as HTMLInputElement).value).toBe(before.title));
    await user.clear(screen.getByLabelText('Tiêu đề *'));
    await user.type(screen.getByLabelText('Tiêu đề *'), 'Tiêu đề đã sửa');
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    await waitFor(() => expect(mockDb.lessons.find((l) => l.id === FREE_N3)!.title).toBe('Tiêu đề đã sửa'));
    const after = mockDb.lessons.find((l) => l.id === FREE_N3)!;
    expect(after.version).toBe(before.version + 1);
    expect(after.vocab.map((v) => v.id)).toEqual(before.vocab.map((v) => v.id));
    expect(after.vocab[0]).toMatchObject({ tip: before.vocab[0]!.tip, romaji: before.vocab[0]!.romaji, hanViet: before.vocab[0]!.hanViet });
    expect(after.quizzes[0]).toMatchObject({ hint: before.quizzes[0]!.hint, correctIndex: before.quizzes[0]!.correctIndex, explanation: before.quizzes[0]!.explanation });
    expect(after.grammars.map((g) => g.id)).toEqual(before.grammars.map((g) => g.id));
  });

  it('409 VERSION_CONFLICT ⇒ hộp thoại; "Ghi đè" gửi lại với version mới nhất', async () => {
    const user = userEvent.setup();
    await openForm(`/admin/lessons/${FREE_N3}/edit`);
    const l = mockDb.lessons.find((x) => x.id === FREE_N3)!;
    await waitFor(() => expect((screen.getByLabelText('Tiêu đề *') as HTMLInputElement).value).toBe(l.title));
    l.version += 1;                                           // admin khác vừa lưu
    l.title = 'Bản của admin khác';
    await user.clear(screen.getByLabelText('Tiêu đề *'));
    await user.type(screen.getByLabelText('Tiêu đề *'), 'Bản của tôi');
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    const dlg = await screen.findByRole('dialog', { name: 'Bài học đã được người khác sửa' });
    expect(l.title).toBe('Bản của admin khác');              // chưa bị ghi đè
    await user.click(within(dlg).getByRole('button', { name: 'Ghi đè' }));
    await waitFor(() => expect(mockDb.lessons.find((x) => x.id === FREE_N3)!.title).toBe('Bản của tôi'));
    expect(mockDb.lessons.find((x) => x.id === FREE_N3)!.version).toBe(2);
  });

  it('409 ⇒ "Tải lại" bỏ thay đổi chưa lưu và nạp bản mới nhất vào form', async () => {
    const user = userEvent.setup();
    await openForm(`/admin/lessons/${FREE_N3}/edit`);
    const l = mockDb.lessons.find((x) => x.id === FREE_N3)!;
    await waitFor(() => expect((screen.getByLabelText('Tiêu đề *') as HTMLInputElement).value).toBe(l.title));
    l.version += 1;
    l.title = 'Bản mới nhất của admin khác';
    await user.clear(screen.getByLabelText('Tiêu đề *'));
    await user.type(screen.getByLabelText('Tiêu đề *'), 'Thay đổi chưa lưu');
    await user.click(screen.getByRole('button', { name: 'Lưu & Xuất bản' }));
    const dlg = await screen.findByRole('dialog', { name: 'Bài học đã được người khác sửa' });
    await user.click(within(dlg).getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect((screen.getByLabelText('Tiêu đề *') as HTMLInputElement).value).toBe('Bản mới nhất của admin khác'));
    expect(screen.queryByRole('dialog', { name: 'Bài học đã được người khác sửa' })).not.toBeInTheDocument();
    // lưu lại ngay với version mới ⇒ thành công, không còn xung đột
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await waitFor(() => expect(useToastStore.getState().toasts.some((t) => t.message.includes('Đã lưu'))).toBe(true));
  });

  it('live ruby preview theo kanji + hiragana đang gõ', async () => {
    const user = userEvent.setup();
    await openForm('/admin/lessons/new');
    await user.type(screen.getByLabelText('Kanji *'), '経験');
    await user.type(screen.getByLabelText('Hiragana *'), 'けいけん');
    const preview = screen.getByLabelText('Xem trước từ vựng 1');
    expect(preview.querySelector('ruby')).not.toBeNull();
    expect(preview.querySelector('rt')).toHaveTextContent('けいけん');
  });
});
