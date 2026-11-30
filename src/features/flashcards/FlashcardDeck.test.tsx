import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '@/stores/useUiStore';
import type { Flashcard } from '@/types/curriculum';
import { FlashcardDeck } from './FlashcardDeck';

const card = (n: number, extra: Partial<Flashcard> = {}): Flashcard => ({
  id: `c${n}`, position: n, kanji: `漢字${n}`, furigana: `かんじ${n}`, meaning: `nghĩa ${n}`, lessonId: 'l1', ...extra,
});

describe('FlashcardDeck (chỉ hiển thị)', () => {
  beforeEach(() => useUiStore.getState().resetFlashcard());

  it('Space lật thẻ; ←/→ chuyển thẻ (vòng tròn) và đưa về mặt trước', async () => {
    const user = userEvent.setup();
    render(<FlashcardDeck cards={[card(1), card(2), card(3)]} />);
    expect(screen.getByText('Thẻ 1 / 3')).toBeInTheDocument();
    const flipBtn = () => screen.getByRole('button', { name: /lật/i });
    expect(flipBtn()).toHaveAttribute('aria-pressed', 'false');

    await user.keyboard(' ');
    expect(flipBtn()).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('Thẻ 2 / 3')).toBeInTheDocument();
    expect(flipBtn()).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByText('Thẻ 3 / 3')).toBeInTheDocument();                 // 2 → 1 → vòng về 3
  });

  it('mặt sau: Hán Việt (ẩn nếu không có), mẹo nhớ mặc định, nghĩa', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<FlashcardDeck cards={[card(1, { hanViet: 'KINH NGHIỆM', tip: 'mẹo riêng' })]} />);
    await user.keyboard(' ');
    expect(screen.getByText(/ÂM HÁN VIỆT: KINH NGHIỆM/)).toBeInTheDocument();
    expect(screen.getByText(/mẹo riêng/)).toBeInTheDocument();
    act(() => useUiStore.getState().resetFlashcard());
    rerender(<FlashcardDeck cards={[card(2)]} />);
    expect(screen.queryByText(/ÂM HÁN VIỆT/)).not.toBeInTheDocument();
    expect(screen.getByText(/Ghi nhớ qua âm Hán Việt tương ứng/)).toBeInTheDocument();
  });

  it('rỗng ⇒ "Thẻ 0 / 0", điều khiển bị vô hiệu, không chèn thẻ giả', () => {
    render(<FlashcardDeck cards={[]} />);
    expect(screen.getByText('Thẻ 0 / 0')).toBeInTheDocument();
    expect(screen.getByText(/Chưa có thẻ nào/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thẻ trước/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Thẻ tiếp/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /lật/i })).not.toBeInTheDocument();
  });

  it('Cần ôn lại / Đã thuộc bị vô hiệu ở Bước 3 (lưu tiến độ là Bước 4)', () => {
    render(<FlashcardDeck cards={[card(1)]} />);
    expect(screen.getByRole('button', { name: 'Cần ôn lại' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Đã thuộc/ })).toBeDisabled();
  });

  it('phím tắt không tranh với ô nhập liệu', async () => {
    const user = userEvent.setup();
    render(<><input aria-label="ô" /><FlashcardDeck cards={[card(1), card(2)]} /></>);
    await user.click(screen.getByLabelText('ô'));
    await user.keyboard(' {ArrowRight}');
    expect(screen.getByText('Thẻ 1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /lật/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('hiện trạng thái học nếu BE trả status', () => {
    render(<FlashcardDeck cards={[card(1, { status: 'mastered' })]} />);
    expect(screen.getByText('Đã thuộc')).toBeInTheDocument();
  });
});
