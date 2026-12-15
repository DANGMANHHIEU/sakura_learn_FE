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
  const items = [{ text: 'いぬ' }, { text: 'ねこ' }, { text: 'とり' }];
  const finish = () => act(() => { spoken.at(-1)!.onend?.(); });

  beforeEach(() => {
    vi.useFakeTimers();
    spoken.length = 0;
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); Reflect.deleteProperty(window, 'speechSynthesis'); vi.clearAllMocks(); });

  it('đọc lần lượt hết danh sách rồi về trạng thái idle', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.play(); });
    expect(result.current).toMatchObject({ status: 'playing', index: 0 });
    expect(spoken[0]!.text).toBe('いぬ');

    finish();
    act(() => { vi.runOnlyPendingTimers(); });
    expect(result.current.index).toBe(1);
    expect(spoken[1]!.text).toBe('ねこ');

    finish();
    act(() => { vi.runOnlyPendingTimers(); });
    finish();
    act(() => { vi.runOnlyPendingTimers(); });
    expect(result.current).toMatchObject({ status: 'idle', index: -1 });
    expect(spoken).toHaveLength(3);
  });

  it('tạm dừng giữ vị trí, tiếp tục đọc lại từ đang dừng; dừng thì về đầu', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.play(); });
    finish();
    act(() => { vi.runOnlyPendingTimers(); });
    act(() => { result.current.pause(); });
    expect(result.current).toMatchObject({ status: 'paused', index: 1 });
    spoken.at(-1)!.onerror?.(); // cancel bắn lỗi 'interrupted' ⇒ phải bị bỏ qua
    act(() => { result.current.play(); });
    expect(spoken.at(-1)!.text).toBe('ねこ');
    act(() => { result.current.stop(); });
    expect(result.current).toMatchObject({ status: 'idle', index: -1 });
  });

  it('tắt tự chuyển ⇒ đọc 1 từ rồi dừng ở từ kế tiếp; tốc độ áp vào rate', () => {
    const { result } = renderHook(() => useVocabAutoPlay(items));
    act(() => { result.current.setAutoNext(false); result.current.setSpeed(1.5); });
    act(() => { result.current.play(); });
    expect(spoken[0]!.rate).toBeCloseTo(0.92 * 1.5);
    finish();
    expect(result.current).toMatchObject({ status: 'paused', index: 1 });
    expect(spoken).toHaveLength(1);
  });
});
