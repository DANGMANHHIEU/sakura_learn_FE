import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { ToastHost } from '@/components/ui/ToastHost';
import { LessonCard } from '@/features/curriculum/LessonCard';
import { LevelSelectorBar } from '@/features/curriculum/LevelSelectorBar';
import { ProPaywallCard } from '@/features/curriculum/ProPaywallCard';
import { FlashcardDeck } from '@/features/flashcards/FlashcardDeck';
import { handleTabKeys } from '@/lib/tabKeys';
import type { LessonSummary } from '@/types/curriculum';

expect.extend(matchers);
declare module 'vitest' {
  interface Assertion { toHaveNoViolations(): void }
}

// jsdom không tính được màu/bố cục thật ⇒ bỏ luật color-contrast ở đây; tương phản được kiểm bằng axe trên trình duyệt thật (e2e/a11y.spec.ts).
const run = (el: Element) => axe(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });

const lesson = (extra: Partial<LessonSummary> = {}): LessonSummary => ({
  id: 'l1', level: 'N5', title: 'Bài 12: So sánh', description: 'Mô tả', skill: { id: 's', name: 'Ngữ pháp' }, durationMinutes: 25,
  accessTier: 'free', sortOrder: 1, vocabCount: 2, grammarCount: 1, locked: false, completed: false, ...extra,
});

describe('a11y (vitest-axe, jsdom) — các thành phần dùng chung', () => {
  it('Modal + ConfirmDialog + Toast', async () => {
    const { container, baseElement } = render(<><Modal title="Tiêu đề" onClose={() => {}} footer={<button type="button">Lưu</button>}><p>Nội dung</p></Modal><ToastHost /></>);
    expect(await run(baseElement)).toHaveNoViolations();
    expect(container).toBeTruthy();
    const dlg = render(<ConfirmDialog title="Xóa" confirmLabel="Xóa" onCancel={() => {}} onConfirm={() => {}}>Chắc chứ?</ConfirmDialog>);
    expect(await run(dlg.baseElement)).toHaveNoViolations();
  });

  it('LessonCard (mở/khóa/đã hoàn thành), ProPaywallCard', async () => {
    const { container } = render(
      <MemoryRouter>
        <ul>
          <li><LessonCard lesson={lesson()} onOpen={() => {}} /></li>
          <li><LessonCard lesson={lesson({ id: 'l2', accessTier: 'pro', locked: true })} onOpen={() => {}} /></li>
          <li><LessonCard lesson={lesson({ id: 'l3', completed: true })} onOpen={() => {}} /></li>
        </ul>
        <ProPaywallCard />
      </MemoryRouter>,
    );
    expect(await run(container)).toHaveNoViolations();
  });

  it('FlashcardDeck (mặt trước và mặt sau) và LevelSelectorBar', async () => {
    const card = { id: 'c1', position: 0, kanji: '桜', furigana: 'さくら', romaji: 'sakura', hanViet: 'ANH', meaning: 'hoa anh đào', lessonId: 'l1' };
    const { container } = render(<><FlashcardDeck cards={[card]} onStatus={() => {}} /><LevelSelectorBar level="N5" onChange={() => {}} /></>);
    expect(await run(container)).toHaveNoViolations();
    await userEvent.setup().keyboard(' ');
    expect(await run(container)).toHaveNoViolations();
  });
});

describe('handleTabKeys (WAI-ARIA tablist)', () => {
  const keys = (key: string, current: string) => {
    const picked: string[] = [];
    let prevented = false;
    handleTabKeys({ key, preventDefault: () => { prevented = true; } } as never, ['a', 'b', 'c'], current, (t) => picked.push(t), (t) => `tab-${t}`);
    return { picked, prevented };
  };
  it('←/→ vòng tròn, Home/End, phím khác bị bỏ qua', () => {
    expect(keys('ArrowRight', 'c').picked).toEqual(['a']);
    expect(keys('ArrowLeft', 'a').picked).toEqual(['c']);
    expect(keys('Home', 'b').picked).toEqual(['a']);
    expect(keys('End', 'b').picked).toEqual(['c']);
    expect(keys('x', 'b')).toEqual({ picked: [], prevented: false });
    expect(keys('ArrowRight', 'a').prevented).toBe(true);
  });
});
