import { Link } from 'react-router-dom';
import { useMe } from '@/features/auth/useAuth';

/** Chỉ hiện với Free (FE.md §8.1). */
export function TrialBanner() {
  const { data: me } = useMe();
  if (!me || me.subscription.tier !== 'free') return null;
  return (
    <div role="region" aria-label="Học thử miễn phí" className="bg-gradient-to-r from-amber-50 to-rose-50 px-4 py-2 text-center text-sm text-slate-800">
      Bạn đang trải nghiệm <b>Bản Học Thử Miễn Phí</b> — một phần bài học bị khóa.{' '}
      <Link to="/pricing" className="ml-1 inline-block rounded-lg bg-torii px-3 py-1 text-xs font-bold text-white hover:bg-rose-700">Nâng cấp Pro ngay</Link>
    </div>
  );
}
