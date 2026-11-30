import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';

/** Chưa đăng nhập → /login?next=… (FE.md §7). Chỉ là UX; BE mới là nơi thi hành quyền. */
export function RequireAuth() {
  const status = useAuthStore((s) => s.status);
  const loc = useLocation();
  if (status === 'unknown') return <PageSkeleton label="Đang kiểm tra phiên đăng nhập…" />;
  if (status === 'anonymous') {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  return <Outlet />;
}
