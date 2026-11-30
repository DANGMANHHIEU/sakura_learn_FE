import { useCallback, useEffect, useRef, useState } from 'react';

// FE.md §9.2. Gọi speak() trực tiếp từ onClick (Safari/iOS yêu cầu thao tác người dùng).
export function useJapaneseSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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

  const speak = useCallback(
    (text: string, opts?: { audioUrl?: string; rate?: number }) => {
      if (opts?.audioUrl) {
        audioRef.current?.pause();
        audioRef.current = new Audio(opts.audioUrl);
        void audioRef.current.play();
        return true;
      }
      if (!supported || !text) return false;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = opts?.rate ?? 0.92;
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
      return true;
    },
    [supported, voice],
  );

  return { speak, supported };
}
