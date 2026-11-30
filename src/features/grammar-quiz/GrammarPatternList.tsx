import type { ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { Jp } from '@/components/shared/Jp';
import { useJapaneseSpeech } from '@/hooks/useJapaneseSpeech';
import { useToastStore } from '@/stores/useToastStore';
import type { GrammarPattern } from '@/types/curriculum';

/** Danh sách mẫu ngữ pháp: cấu trúc · ý nghĩa · 📌 sắc thái · ví dụ có "Nghe mẫu" (FE.md §8.1). */
export function GrammarPatternList({ grammars, quizLink }: { grammars: GrammarPattern[]; quizLink?: ReactNode }) {
  const { speak } = useJapaneseSpeech();
  const toast = useToastStore((s) => s.push);
  if (grammars.length === 0) return <p className="text-sm text-slate-500">Bài này chưa có mẫu ngữ pháp.</p>;
  return (
    <ol className="space-y-4">
      {grammars.map((g, i) => (
        <li key={g.id} className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase text-slate-500">Mẫu ngữ pháp {i + 1}</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900"><Jp>{g.pattern}</Jp></p>
          <p className="text-sm text-slate-700"><span className="font-semibold">Cấu trúc:</span> <Jp>{g.structure}</Jp></p>
          <p className="text-sm text-slate-700"><span className="font-semibold">Ý nghĩa:</span> {g.meaning}</p>
          {g.nuance && <p className="mt-1 text-sm text-slate-600">📌 {g.nuance}</p>}
          {g.exampleJp && (
            <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm">
              <p className="flex items-center gap-2">
                <Jp className="font-semibold">{g.exampleJp}</Jp>
                <button
                  type="button"
                  aria-label="Nghe mẫu"
                  onClick={() => { if (!speak(g.exampleJp!)) toast('Trình duyệt chưa hỗ trợ phát âm tiếng Nhật.', 'error'); }}
                  className="rounded-full p-1.5 text-slate-600 hover:bg-slate-200"
                >
                  <Volume2 aria-hidden="true" size={16} />
                </button>
              </p>
              {g.exampleVi && <p className="text-slate-600">{g.exampleVi}</p>}
            </div>
          )}
          {i === 0 && quizLink}
        </li>
      ))}
    </ol>
  );
}
