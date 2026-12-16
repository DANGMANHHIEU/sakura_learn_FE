import { UserPlus } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { authHref, useIsGuest } from './useAuth';

/** Khách học thử: nhắc rằng tiến độ/XP không được lưu, mời đăng ký (miễn phí). */
export function GuestBanner() {
  const guest = useIsGuest();
  const { pathname, search } = useLocation();
  if (!guest) return null;
  const next = pathname + search;
  return (
    <div role="region" aria-label="Đang học thử không cần tài khoản" className="bg-gradient-to-r from-sky-50 to-rose-50 px-4 py-2 text-center text-sm text-slate-800">
      Bạn đang <b>học thử không cần tài khoản</b> — tiến độ và điểm XP sẽ không được lưu.{' '}
      <Link to={authHref('register', next)} className="ml-1 inline-flex items-center gap-1 rounded-lg bg-torii px-3 py-1 text-xs font-bold text-white hover:bg-rose-700">
        <UserPlus aria-hidden="true" size={14} /> Đăng ký miễn phí
      </Link>
      <Link to={authHref('login', next)} className="ml-2 text-xs font-bold text-slate-700 underline hover:text-slate-900">Đăng nhập</Link>
    </div>
  );
}
