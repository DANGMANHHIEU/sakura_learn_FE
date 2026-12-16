import { ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import { useEffect } from 'react';
import { AudioSpeakerBtn } from '@/components/shared/AudioSpeakerBtn';
import { FuriganaRuby } from '@/components/shared/FuriganaRuby';
import { Jp } from '@/components/shared/Jp';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';
import type { Flashcard } from '@/types/curriculum';

const INTERACTIVE = 'a,button,input,select,textarea,[role="dialog"] *';

/**
 * Bộ thẻ (FE.md §8.1). "Cần ôn lại"/"Đã thuộc (+10 XP)" gọi `onStatus` (cha lưu qua `PUT /cards/:vocabId/progress`,
 * optimistic) rồi sang thẻ kế; không có `onStatus` ⇒ chỉ xem (hai nút bị vô hiệu). Rỗng ⇒ trạng thái rỗng, không chèn thẻ giả (FE.md §6).
 * Bàn phím: Space lật, ←/→ chuyển thẻ.
 */
export function FlashcardDeck({ cards, onStatus, showXp = true }: { cards: Flashcard[]; onStatus?: (card: Flashcard, status: 'mastered' | 'review') => void; /** false: khách học thử (không cộng XP) */ showXp?: boolean }) {
  const index = useUiStore((s) => s.flashcardIndex);
  const flipped = useUiStore((s) => s.flashcardFlipped);
  const setFlashcard = useUiStore((s) => s.setFlashcard);
  const total = cards.length;
  const safeIndex = total === 0 ? 0 : Math.min(index, total - 1);
  const card = cards[safeIndex];

  const go = (delta: number) => { if (total > 0) setFlashcard((safeIndex + delta + total) % total, false); };
  const flip = () => { if (total > 0) setFlashcard(safeIndex, !flipped); };
  const mark = (status: 'mastered' | 'review') => {
    if (!card || !onStatus) return;
    onStatus(card, status);
    if (total > 1) go(1);
  };

  useEffect(() => {
    if (total === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest(INTERACTIVE)) return;               // không tranh phím với nút/ô nhập/modal
      if (e.key === ' ') { e.preventDefault(); flip(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return (
    <section aria-label="Flashcard Kanji và từ vựng" className="space-y-4">
      <div className="flex items-center justify-between text-sm font-bold text-slate-600">
        <span>Thẻ {total === 0 ? 0 : safeIndex + 1} / {total}</span>
        {card?.status && (
          <span className={cn('rounded-full px-2 py-0.5 text-xs', card.status === 'mastered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800')}>
            {card.status === 'mastered' ? 'Đã thuộc' : 'Cần ôn lại'}
          </span>
        )}
      </div>

      {!card ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-600 shadow-soft">Chưa có thẻ nào ở cấp độ này (các bài đã mở khóa chưa có từ vựng).</p>
      ) : (
        <div className="perspective-1000">
          <button
            type="button"
            onClick={flip}
            aria-pressed={flipped}
            className={cn('relative block h-72 w-full transition-transform duration-500 transform-style-3d', flipped && 'rotate-y-180')}
          >
            <span className={cn('absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white p-6 shadow-card backface-hidden', flipped && 'pointer-events-none')} aria-hidden={flipped}>
              <span className="sr-only">Lật thẻ để xem nghĩa. </span>
              <FuriganaRuby kanji={card.kanji} furigana={card.furigana} className="text-5xl font-black text-slate-900" />
              {card.romaji && <span className="mt-3 text-sm font-semibold text-slate-500">{card.romaji}</span>}
              <span className="mt-4 inline-flex items-center gap-1 text-xs text-slate-500"><RotateCw aria-hidden="true" size={12} /> Bấm hoặc nhấn Space để lật</span>
            </span>
            <span className="absolute inset-0 flex rotate-y-180 flex-col items-center justify-center rounded-2xl bg-slate-900 p-6 text-center text-white shadow-card backface-hidden" aria-hidden={!flipped}>
              <span className="sr-only">Lật về mặt trước. </span>
              {card.hanViet && <span className="mb-2 rounded-full bg-rose-700 px-3 py-0.5 text-xs font-extrabold">ÂM HÁN VIỆT: {card.hanViet}</span>}
              <span className="text-2xl font-extrabold">{card.meaning}</span>
              <span className="mt-3 text-sm text-slate-300">💡 Mẹo nhớ: {card.tip ?? 'Ghi nhớ qua âm Hán Việt tương ứng.'}</span>
              {card.exampleJp && (
                <span className="mt-3 text-sm"><Jp>{card.exampleJp}</Jp>{card.exampleVi && <span className="block text-slate-400">{card.exampleVi}</span>}</span>
              )}
            </span>
          </button>
          <div className="mt-2 flex justify-center">
            <AudioSpeakerBtn text={card.furigana} audioUrl={card.audioUrl} label={`Nghe phát âm ${card.furigana}`} />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" disabled={total === 0} onClick={() => go(-1)}><ChevronLeft aria-hidden="true" size={16} /> Thẻ trước</Button>
        <Button variant="secondary" disabled={!card || !onStatus} onClick={() => mark('review')}>Cần ôn lại</Button>
        <Button variant="secondary" disabled={!card || !onStatus} onClick={() => mark('mastered')}>{showXp ? 'Đã thuộc (+10 XP)' : 'Đã thuộc'}</Button>
        <Button variant="secondary" disabled={total === 0} onClick={() => go(1)}>Thẻ tiếp <ChevronRight aria-hidden="true" size={16} /></Button>
      </div>
    </section>
  );
}
