import { Crown, Flame, LogOut, Settings, Star } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authHref, useIsGuest, useLogout, useMe } from '@/features/auth/useAuth';
import { useMeStats } from '@/features/progress/hooks';
import { useToastStore } from '@/stores/useToastStore';

export function AppHeader() {
  const { data: me } = useMe();
  const guest = useIsGuest();
  const { pathname, search } = useLocation();
  const logout = useLogout();
  const navigate = useNavigate();
  const { data: stats } = useMeStats();
  const toast = useToastStore((x) => x.push);
  const isPro = me?.subscription.tier === 'pro';

  return (
    <header className="sticky top-0 z-40 bg-slate-900 text-white shadow-soft">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex shrink-0 items-center gap-3">
          <span lang="ja" className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-torii font-jp text-lg font-black">桜</span>
          <span className="hidden text-lg font-extrabold min-[420px]:inline">Sakura<span className="text-rose-400">Learn</span></span>
          <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold sm:inline">N5 – N1</span>
        </Link>
        <nav aria-label="Tài khoản" className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {me?.role === 'admin' && (
            <Link to="/admin/lessons" className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10">
              <Settings aria-hidden="true" size={16} /><span className="sr-only sm:not-sr-only">Quản trị</span>
            </Link>
          )}
          {stats && (
            <>
              <button
                type="button"
                aria-label={`Chuỗi học ${stats.streakDays} ngày`}
                onClick={() => toast(stats.streakDays > 0 ? `🔥 Chuỗi ${stats.streakDays} ngày — tiếp tục phát huy nhé!` : 'Học một thẻ hôm nay để bắt đầu chuỗi ngày học 🔥', 'info')}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold"
              >
                <Flame aria-hidden="true" size={14} className="text-orange-400" /> {stats.streakDays}<span className="hidden sm:inline"> ngày</span>
              </button>
              <span aria-label={`Tổng ${stats.xp} XP`} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">
                <Star aria-hidden="true" size={14} className="text-amber-300" /> {stats.xp.toLocaleString('vi-VN')} XP
              </span>
            </>
          )}
          {me && (
            isPro ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1 text-xs font-bold">
                <span className="sm:hidden">Pro</span><span className="hidden sm:inline">Hội viên Pro</span> <Crown aria-hidden="true" size={14} />
              </span>
            ) : (
              <Link to="/pricing" className="rounded-full bg-gradient-to-r from-amber-500 to-torii px-3 py-1 text-xs font-bold">
                <span className="sm:hidden">Free</span><span className="hidden sm:inline">Học thử (Free)</span><span className="sr-only sm:hidden"> — nâng cấp Pro</span>
              </Link>
            )
          )}
          {guest ? (
            <>
              <Link to={authHref('login', pathname + search)} className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10">Đăng nhập</Link>
              <Link to={authHref('register', pathname + search)} className="rounded-lg bg-torii px-3 py-2 text-sm font-bold hover:bg-rose-700">Đăng ký</Link>
            </>
          ) : (
            <>
              <span className="hidden text-sm text-slate-300 md:inline">{me?.fullName}</span>
              <button
                type="button"
                aria-label="Đăng xuất"
                disabled={logout.isPending}
                onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <LogOut aria-hidden="true" size={18} />
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
