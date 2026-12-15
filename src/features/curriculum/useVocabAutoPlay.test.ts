import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVocabAutoPlay } from './useVocabAutoPlay';

class FakeUtterance {
  text: string; lang = ''; rate = 1; voice: unknown = null;
  onend: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(t: string) { this.text = t; }
}

describe('useVocabAutoPlay', () => {
  const spoken: FakeUtterance[] = [];
  const synth = {
    getVoices: vi.fn(() => [{ lang: 'ja-JP' }]),
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  const items = [{ text: 'いぬ', example: 'いぬがいます。' }, { text: 'ねこ' }, { text: 'とり' }];
  /** Kết thúc câu đang đọc rồi chạy hết khoảng nghỉ. */
  const finish = () => {
    act(() => { spoken.at(-1)!.onend?.(); });
    act(() => { vi.runOnlyPendingTimers(); });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    spoken.length = 0;
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); Reflect.deleteProperty(window, 'speechSynthesis'); vi.clearAllMocks(); });

  it('đọc lần lượt hết danh sách (không đọc ví dụ mặc định) rồi về idle', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.toggle(); });
    expect(result.current).toMatchObject({ status: 'playing', index: 0 });
    finish();
    expect(result.current.index).toBe(1);
    finish();
    finish();
    expect(result.current).toMatchObject({ status: 'idle', index: -1 });
    expect(spoken.map((u) => u.text)).toEqual(['いぬ', 'ねこ', 'とり']);
  });

  it('bật "Đọc cả ví dụ" ⇒ đọc từ rồi câu ví dụ, từ không có ví dụ thì sang luôn', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.setWithExample(true); });
    act(() => { result.current.toggle(); });
    finish();
    expect(result.current.index).toBe(0);
    finish();
    finish();
    expect(spoken.map((u) => u.text)).toEqual(['いぬ', 'いぬがいます。', 'ねこ', 'とり']);
  });

  it('toggle: tạm dừng giữ vị trí, tiếp tục đọc lại từ đang dừng; restart về đầu', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.toggle(); });
    finish();
    act(() => { result.current.toggle(); });
    expect(result.current).toMatchObject({ status: 'paused', index: 1 });
    spoken.at(-1)!.onerror?.(); // cancel bắn lỗi 'interrupted' ⇒ phải bị bỏ qua
    act(() => { result.current.toggle(); });
    expect(spoken.at(-1)!.text).toBe('ねこ');
    act(() => { result.current.restart(); });
    expect(result.current).toMatchObject({ status: 'playing', index: 0 });
  });

  it('playFrom(i) phát từ từ thứ i; tốc độ áp vào rate', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.setSpeed(1.5); });
    act(() => { result.current.playFrom(2); });
    expect(result.current).toMatchObject({ status: 'playing', index: 2 });
    expect(spoken[0]).toMatchObject({ text: 'とり' });
    expect(spoken[0]!.rate).toBeCloseTo(0.92 * 1.5);
  });
});
