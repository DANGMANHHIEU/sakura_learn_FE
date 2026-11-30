import { Volume2 } from 'lucide-react';
import { useJapaneseSpeech } from '@/hooks/useJapaneseSpeech';
import { useToastStore } from '@/stores/useToastStore';

export function AudioSpeakerBtn({ text, audioUrl, label = 'Nghe phát âm' }: { text: string; audioUrl?: string; label?: string }) {
  const { speak } = useJapaneseSpeech();
  const toast = useToastStore((s) => s.push);
  return (
    <button
      type="button"
      aria-label={label}
      className="rounded-full p-2 text-slate-600 hover:bg-slate-100"
      onClick={() => { if (!speak(text, { audioUrl })) toast('Trình duyệt chưa hỗ trợ phát âm tiếng Nhật.', 'error'); }}
    >
      <Volume2 aria-hidden="true" size={18} />
    </button>
  );
}
