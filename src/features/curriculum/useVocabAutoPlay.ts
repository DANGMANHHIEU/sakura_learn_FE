import { useCallback, useEffect, useRef, useState } from 'react';
import { useJapaneseSpeech } from '@/hooks/useJapaneseSpeech';

export type AutoPlayStatus = 'idle' | 'playing' | 'paused';
export interface AutoPlayItem { text: string; audioUrl?: string }

export const AUTO_PLAY_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;
/** Khoảng nghỉ giữa 2 từ (ms, ở tốc độ 1x). */
const GAP_MS = 900;

/**
 * Phát lần lượt danh sách từ (file audio nếu có, không thì TTS ja-JP).
 * - Tạm dừng: dừng ngay, giữ vị trí; bấm phát lại sẽ đọc lại từ đang dừng.
 * - Dừng: về đầu danh sách.
 * - Tắt "Tự chuyển từ tiếp theo": đọc xong 1 từ thì dừng ở từ kế tiếp.
 */
export function useVocabAutoPlay(items: AutoPlayItem[]) {
  const { speak, cancel, supported } = useJapaneseSpeech();
  const [status, setStatus] = useState<AutoPlayStatus>('idle');
  const [index, setIndex] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const [autoNext, setAutoNext] = useState(true);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const settings = useRef({ speed, autoNext });
  settings.current = { speed, autoNext };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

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
    setIndex(i);
    setStatus('playing');
    const ok = speak(item.text, {
      audioUrl: item.audioUrl,
      speed: settings.current.speed,
      onEnd: () => {
        const last = i + 1 >= itemsRef.current.length;
        if (!settings.current.autoNext) {
          setStatus(last ? 'idle' : 'paused');
          setIndex(last ? -1 : i + 1);
          return;
        }
        timer.current = setTimeout(() => playAtRef.current(i + 1), GAP_MS / settings.current.speed);
      },
      // Bị ngắt (vd: người dùng bấm loa của 1 từ) hoặc lỗi phát ⇒ tạm dừng, giữ vị trí.
      onError: () => { clearTimer(); setStatus('paused'); },
    });
    if (!ok) {
      setStatus('idle');
      setIndex(-1);
    }
    return ok;
  };

  /** Bắt đầu / tiếp tục. Trả về false nếu trình duyệt không phát được. */
  const play = useCallback(
    (from?: number) => playAtRef.current(from ?? (status === 'paused' && index >= 0 ? index : 0)),
    [status, index],
  );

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

  useEffect(() => clearTimer, []);
  // Đổi bài học (danh sách mới) ⇒ dừng.
  useEffect(() => stop, [items.length, stop]);

  return { status, index, speed, setSpeed, autoNext, setAutoNext, play, pause, stop, supported };
}
