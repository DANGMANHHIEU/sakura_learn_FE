import { Outlet } from 'react-router-dom';
import { AppHeader } from '@/components/shared/AppHeader';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { GuestBanner } from '@/features/auth/GuestBanner';
import { TrialBanner } from '@/features/curriculum/TrialBanner';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';

/** Khung trang học — CÔNG KHAI: khách cũng vào được (học thử bài Free). */
export function StudentLayout() {
  const degraded = useUiStore((s) => s.degraded);
  const status = useAuthStore((s) => s.status);
  // Chờ khôi phục phiên (refresh cookie) xong để không tải nhầm dữ liệu khách rồi mới đổi sang dữ liệu tài khoản.
  if (status === 'unknown') return <PageSkeleton label="Đang kiểm tra phiên đăng nhập…" />;
  return (
    <div className="min-h-screen bg-washi">
      <AppHeader />
      <GuestBanner />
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
