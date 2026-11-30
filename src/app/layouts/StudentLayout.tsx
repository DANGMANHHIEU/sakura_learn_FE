import { Outlet } from 'react-router-dom';
import { AppHeader } from '@/components/shared/AppHeader';
import { TrialBanner } from '@/features/curriculum/TrialBanner';
import { useUiStore } from '@/stores/useUiStore';

export function StudentLayout() {
  const degraded = useUiStore((s) => s.degraded);
  return (
    <div className="min-h-screen bg-washi">
      <AppHeader />
      <TrialBanner />
      {degraded.length > 0 && (
        <div role="status" className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">
          Đang đồng bộ gói/tiến độ… Một số thông tin có thể chưa chính xác.
        </div>
      )}
      <Outlet />
    </div>
  );
}
