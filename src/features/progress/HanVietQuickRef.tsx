import { Jp } from '@/components/shared/Jp';

/** Thẻ "Bí quyết cho người Việt" — nội dung tĩnh (FE.md §8.1). */
export function HanVietQuickRef() {
  const rows = [
    { vi: 'KINH', ja: 'ケイ', note: '-NH → -EI' },
    { vi: 'CÔNG', ja: 'コウ', note: '-NG → -OU' },
    { vi: 'ĐỘNG', ja: 'ドウ', note: '-NG → -OU' },
  ];
  return (
    <aside aria-labelledby="hv-title" className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-card">
      <h2 id="hv-title" className="text-base font-extrabold">Bí quyết cho người Việt</h2>
      <p className="mt-1 text-sm text-slate-300">Âm Hán Việt kết thúc bằng <b>-NH</b>/<b>-NG</b> thường tương ứng âm On kết thúc bằng <b>-EI</b>/<b>-OU</b>.</p>
      <ul className="mt-3 space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.vi} className="flex justify-between rounded-lg bg-white/10 px-3 py-1.5">
            <span>{r.vi} → <Jp className="font-bold">{r.ja}</Jp></span>
            <span className="text-slate-300">{r.note}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
