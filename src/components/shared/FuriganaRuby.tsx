import { splitOkurigana } from '@/lib/furigana';

export function FuriganaRuby({ kanji, furigana, className = '' }: { kanji: string; furigana: string; className?: string }) {
  const p = splitOkurigana(kanji, furigana);
  if (!p) return <span lang="ja" className={`font-jp ${className}`}>{kanji}</span>;
  return (
    <span lang="ja" className={`font-jp ${className}`}>
      {p.prefix}
      <ruby>
        {p.base}
        <rt className="select-none text-[0.55em] font-medium text-slate-500">{p.reading}</rt>
      </ruby>
      {p.suffix}
    </span>
  );
}
