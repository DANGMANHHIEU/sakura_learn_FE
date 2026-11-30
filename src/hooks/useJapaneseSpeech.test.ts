import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJapaneseSpeech } from './useJapaneseSpeech';

class FakeUtterance { text: string; lang = ''; rate = 1; voice: unknown = null; constructor(t: string) { this.text = t; } }

describe('useJapaneseSpeech', () => {
  const ja = { lang: 'ja-JP', name: 'ja' };
  const synth = { getVoices: vi.fn(() => [{ lang: 'en-US' }, ja]), speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };

  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  });
  afterEach(() => { vi.unstubAllGlobals(); Reflect.deleteProperty(window, 'speechSynthesis'); vi.clearAllMocks(); });

  it('đọc bằng giọng ja-JP với đúng chuỗi truyền vào', () => {
    const { result } = renderHook(() => useJapaneseSpeech());
    expect(result.current.supported).toBe(true);
    expect(result.current.speak('けいけん')).toBe(true);
    const u = synth.speak.mock.calls[0]![0] as FakeUtterance;
    expect(u).toMatchObject({ text: 'けいけん', lang: 'ja-JP', rate: 0.92 });
    expect(u.voice).toBe(ja);
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('chuỗi rỗng ⇒ false (caller hiện toast)', () => {
    const { result } = renderHook(() => useJapaneseSpeech());
    expect(result.current.speak('')).toBe(false);
  });

  it('trình duyệt không hỗ trợ ⇒ false', () => {
    Reflect.deleteProperty(window, 'speechSynthesis');
    const { result } = renderHook(() => useJapaneseSpeech());
    expect(result.current.supported).toBe(false);
    expect(result.current.speak('こんにちは')).toBe(false);
  });
});
