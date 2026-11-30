import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { describeError } from '@/api/errors';
import { ForbiddenPage } from './ForbiddenPage';
import { useMe } from './useAuth';

/** Sai role → trang 403 (không redirect). Chỉ là UX; BE bắt buộc @PreAuthorize cho /admin/** (FE.md §7). */
export function RequireRole({ role, children }: { role: 'admin' | 'student'; children?: ReactNode }) {
  const { data: me, isPending, error, refetch } = useMe();
  if (isPending) return <PageSkeleton />;
  if (error || !me) {
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md text-center">
        <p className="text-sm text-slate-700">{describeError(error)}</p>
        <button type="button" className="mt-4 rounded-xl bg-torii px-4 py-2 text-sm font-bold text-white" onClick={() => void refetch()}>
          Thử lại
        </button>
      </div>
    );
  }
  if (me.role !== role) return <ForbiddenPage />;
  return <>{children ?? <Outlet />}</>;
}
