import { Crown } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

/** Che nội dung Pro (quiz, giải thích, chi tiết bài) và dẫn tới /pricing; giữ nguyên level/tab nền (FE.md §8.1). */
export function ProPaywallCard({ title = 'Nội dung dành cho hội viên Pro' }: { title?: string }) {
  const { search } = useLocation();
  return (
    <div role="region" aria-label="Nội dung gói Pro" className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 p-6 text-center">
      <Crown aria-hidden="true" className="mx-auto text-amber-600" size={32} />
      <h3 className="mt-2 text-lg font-extrabold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">Nâng cấp Sakura Pro để mở khóa toàn bộ bài học, flashcard và mini quiz của cấp độ này.</p>
      <Link to={{ pathname: '/pricing', search }} className="mt-4 inline-flex rounded-xl bg-torii px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-rose-700">
        Xem các gói Pro
      </Link>
    </div>
  );
}
