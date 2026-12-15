import { useCallback, useEffect, useRef, useState } from 'react';
import { useJapaneseSpeech } from '@/hooks/useJapaneseSpeech';

export type AutoPlayStatus = 'idle' | 'playing' | 'paused';
export interface AutoPlayItem { text: string; audioUrl?: string; example?: string }

export const AUTO_PLAY_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;
/** Khoảng nghỉ giữa 2 từ (ms, ở tốc độ 1x). */
const GAP_MS = 900;
/** Khoảng nghỉ giữa từ và câu ví dụ của nó. */
const EXAMPLE_GAP_MS = 500;

/**
 * Phát lần lượt danh sách từ (file audio nếu có, không thì TTS ja-JP), tuỳ chọn đọc kèm câu ví dụ.
 * - toggle(): Phát ⇄ Tạm dừng (tiếp tục sẽ đọc lại từ đang dừng).
 * - playFrom(i): phát từ từ thứ i trở đi; restart() = playFrom(0).
 */
export function useVocabAutoPlay(items: AutoPlayItem[]) {
  const { speak, cancel, supported } = useJapaneseSpeech();
  const [status, setStatus] = useState<AutoPlayStatus>('idle');
  const [index, setIndex] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const [withExample, setWithExample] = useState(false);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const settings = useRef({ speed, withExample });
  settings.current = { speed, withExample };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const later = (fn: () => void, ms: number) => {
    timer.current = setTimeout(fn, ms / settings.current.speed);
  };

  const onError = () => { clearTimer(); setStatus('paused'); };

  const playAtRef = useRef<(i: number) => boolean>(() => false);
  playAtRef.current = (i: number) => {
    clearTimer();
    const list = itemsRef.current;
    if (i < 0 || i >= list.length) {
      setStatus('idle');
      setIndex(-1);
      return true;
    }
    const item = list[i]!;
    const next = () => later(() => playAtRef.current(i + 1), GAP_MS);
    setIndex(i);
    setStatus('playing');
    const ok = speak(item.text, {
      audioUrl: item.audioUrl,
      speed: settings.current.speed,
      onEnd: () => {
        const ex = settings.current.withExample ? item.example?.trim() : '';
        if (!ex) return next();
        later(() => {
          // Câu ví dụ luôn đọc bằng TTS; nếu không phát được thì bỏ qua sang từ kế tiếp.
          if (!speak(ex, { speed: settings.current.speed, onEnd: next, onError })) next();
        }, EXAMPLE_GAP_MS);
      },
      // Bị ngắt (vd: người dùng bấm loa của 1 từ) hoặc lỗi phát ⇒ tạm dừng, giữ vị trí.
      onError,
    });
    if (!ok) {
      setStatus('idle');
      setIndex(-1);
    }
    return ok;
  };

  /** Phát từ từ thứ i. Trả về false nếu trình duyệt không phát được. */
  const playFrom = useCallback((i: number) => playAtRef.current(i), []);
  const restart = useCallback(() => playAtRef.current(0), []);

  const pause = useCallback(() => {
    clearTimer();
    cancel();
    setStatus((s) => (s === 'playing' ? 'paused' : s));
  }, [cancel]);

  const stop = useCallback(() => {
    clearTimer();
    cancel();
    setStatus('idle');
    setIndex(-1);
  }, [cancel]);

  /** Phát ⇄ Tạm dừng. Trả về false nếu trình duyệt không phát được. */
  const toggle = useCallback(() => {
    if (status === 'playing') { pause(); return true; }
    return playAtRef.current(status === 'paused' && index >= 0 ? index : 0);
  }, [status, index, pause]);

  useEffect(() => clearTimer, []);
  // Đổi bài học (danh sách mới) / đóng modal ⇒ dừng.
  useEffect(() => stop, [items.length, stop]);

  return { status, index, speed, setSpeed, withExample, setWithExample, toggle, playFrom, restart, pause, stop, supported };
}
