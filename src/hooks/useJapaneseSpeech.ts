import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeakOptions {
  audioUrl?: string;
  /** Tốc độ đọc TTS gốc (mặc định 0.92). */
  rate?: number;
  /** Hệ số tốc độ phát (1 = bình thường) — áp dụng cho cả file audio lẫn TTS. */
  speed?: number;
  /** Gọi khi đọc xong trọn vẹn (không gọi nếu bị cancel() bởi chính hook này). */
  onEnd?: () => void;
  /** Gọi khi phát lỗi hoặc bị chỗ khác ngắt ngang (vd: bấm loa của từ khác). */
  onError?: () => void;
}

// Dùng chung 1 audio element cho cả app ⇒ bấm loa từ khác sẽ ngắt file đang phát.
let sharedAudio: HTMLAudioElement | null = null;

// FE.md §9.2. Gọi speak() trực tiếp từ onClick (Safari/iOS yêu cầu thao tác người dùng).
export function useJapaneseSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Giữ tham chiếu utterance để Chrome không GC mất (khiến onend không bao giờ bắn).
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  // Mỗi lần speak/cancel tăng token ⇒ callback của lượt cũ bị bỏ qua.
  const tokenRef = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis; // giữ tham chiếu để cleanup luôn an toàn
    const pick = () => setVoice(synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null);
    pick();
    synth.addEventListener('voiceschanged', pick);
    return () => {
      synth.removeEventListener('voiceschanged', pick);
      synth.cancel();
    };
  }, [supported]);

  useEffect(() => () => {
    tokenRef.current += 1;
    audioRef.current?.pause();
  }, []);

  const cancel = useCallback(() => {
    tokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }, []);

  const speak = useCallback(
    (text: string, opts?: SpeakOptions) => {
      const token = ++tokenRef.current;
      const alive = () => token === tokenRef.current;
      const end = () => { if (alive()) opts?.onEnd?.(); };
      const fail = () => { if (alive()) opts?.onError?.(); };
      const speed = opts?.speed ?? 1;

      if (opts?.audioUrl) {
        sharedAudio?.pause();
        if (supported) window.speechSynthesis.cancel();
        const a = new Audio(opts.audioUrl);
        a.playbackRate = speed;
        a.onended = end;
        a.onerror = fail;
        a.onpause = () => { if (!a.ended) fail(); };
        sharedAudio = a;
        audioRef.current = a;
        void a.play().catch(fail);
        return true;
      }
      if (!supported || !text) return false;
      sharedAudio?.pause();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = (opts?.rate ?? 0.92) * speed;
      if (voice) u.voice = voice;
      u.onend = end;
      u.onerror = fail;
      utterRef.current = u;
      window.speechSynthesis.speak(u);
      return true;
    },
    [supported, voice],
  );

  return { speak, cancel, supported };
}
