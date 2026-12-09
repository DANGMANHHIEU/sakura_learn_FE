import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { refreshAccessToken } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { safeNext } from './safeNext';

/** Trang hứng redirect sau khi BE đặt cookie HttpOnly refresh_token từ luồng OAuth2. */
export function OAuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const next = safeNext(params.get('next'), '');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await refreshAccessToken();
        if (!token) throw new Error('no_token');
        const me = await qc.fetchQuery({ queryKey: queryKeys.me, queryFn: authApi.me, staleTime: 0 });
        if (cancelled) return;
        navigate(next || (me.role === 'admin' ? '/admin/lessons' : '/'), { replace: true });
      } catch {
        if (cancelled) return;
        useAuthStore.getState().setAnonymous();
        navigate('/login?oauth_error=session_failed', { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate, next, qc]);

  return <PageSkeleton label="Đang hoàn tất đăng nhập…" />;
}
