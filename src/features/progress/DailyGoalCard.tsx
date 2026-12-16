import { Flame, Target } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Skeleton';
import { authHref, useIsGuest } from '@/features/auth/useAuth';
import { cn } from '@/lib/utils';
import { useMeStats, useUpdateSettings } from './hooks';

const GOALS = [10, 20, 30, 50];

function Bar({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, goal)) * 100));
  return (
    <div>
      <div className="flex justify-between text-xs font-bold text-slate-600"><span>{label}</span><span>{value}/{goal}</span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)} className="mt-1 h-2 rounded-full bg-slate-100">
        <div className={cn('h-2 rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Mục tiêu hôm nay + tổng XP (FE.md §8.1 "Sidebar"): dữ liệu từ `GET /me/stats` (ngày theo giờ Việt Nam do BE tính). */
export function DailyGoalCard() {
  const guest = useIsGuest();
  return guest ? <GuestGoalCard /> : <MemberGoalCard />;
}

/** Khách: không có /me/stats ⇒ thay bằng lời mời đăng ký để bắt đầu lưu tiến độ. */
function GuestGoalCard() {
  const { pathname, search } = useLocation();
  const next = pathname + search;
  return (
    <section aria-label="Lưu tiến độ học" className="space-y-3 rounded-2xl bg-white p-5 shadow-soft">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Target aria-hidden="true" size={18} /> Mục tiêu hôm nay</h2>
      <p className="text-sm text-slate-600">
        Tạo tài khoản <b>miễn phí</b> để lưu bài đã học, theo dõi mục tiêu mỗi ngày, tích điểm XP và giữ chuỗi ngày học 🔥.
      </p>
      <Link to={authHref('register', next)} className="block rounded-xl bg-torii px-4 py-2 text-center text-sm font-bold text-white hover:bg-rose-700">Đăng ký miễn phí</Link>
      <Link to={authHref('login', next)} className="block text-center text-sm font-bold text-slate-700 underline">Tôi đã có tài khoản</Link>
    </section>
  );
}

function MemberGoalCard() {
  const q = useMeStats();
  const settings = useUpdateSettings();
  const { search } = useLocation();
  if (q.isPending) return <Skeleton className="h-40" />;
  if (q.isError) return <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-soft">Chưa tải được mục tiêu hôm nay.</p>;
  const { xp, streakDays, daily } = q.data;
  return (
    <section aria-label="Mục tiêu hôm nay" className="space-y-3 rounded-2xl bg-white p-5 shadow-soft">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Target aria-hidden="true" size={18} /> Mục tiêu hôm nay</h2>
      <Bar label="Thẻ đã ôn" value={daily.cardsDone} goal={daily.cardsGoal} color="bg-torii" />
      <Bar label="Phút nghe Kaiwa" value={daily.listeningMinutes} goal={daily.listeningGoal} color="bg-emerald-500" />
      <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
        Mục tiêu thẻ / ngày
        <select
          value={GOALS.includes(daily.cardsGoal) ? daily.cardsGoal : ''}
          disabled={settings.isPending}
          onChange={(e) => settings.mutate({ dailyCardsGoal: Number(e.target.value) })}
          className="rounded-lg border border-slate-300 bg-white px-2 py-1"
        >
          {!GOALS.includes(daily.cardsGoal) && <option value="">{daily.cardsGoal}</option>}
          {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
        <span className="font-bold text-slate-700">Tổng điểm XP</span>
        <span data-testid="total-xp" className="text-lg font-black text-amber-600">{xp.toLocaleString('vi-VN')}</span>
      </div>
      <p className="flex items-center gap-1 text-sm text-slate-600"><Flame aria-hidden="true" size={14} className="text-orange-500" /> Chuỗi học: <b>{streakDays} ngày</b></p>
      <Link to={{ pathname: '/', search }} className="block rounded-xl bg-slate-900 px-4 py-2 text-center text-sm font-bold text-white hover:bg-slate-800">Học tiếp ngay</Link>
    </section>
  );
}
