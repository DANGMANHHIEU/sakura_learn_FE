import { QueryCache, QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { describeError, isApiError } from '@/api/errors';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ToastHost } from '@/components/ui/ToastHost';
import { useAuthBootstrap } from '@/features/auth/useAuth';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToastStore } from '@/stores/useToastStore';

export function makeQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      // 503 DEPENDENCY_UNAVAILABLE / 429 RATE_LIMITED: toast (kèm nút Thử lại ở khối lỗi của từng màn) — FE.md §10.2
      onError: (error) => {
        if (!isApiError(error) || (error.code !== 'DEPENDENCY_UNAVAILABLE' && error.code !== 'RATE_LIMITED')) return;
        const { toasts, push } = useToastStore.getState();
        const message = describeError(error);
        if (!toasts.some((t) => t.message === message)) push(message, 'error');
      },
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Chỉ thử lại 1 lần cho GET khi hạ tầng tạm lỗi (503 DEPENDENCY_UNAVAILABLE / lỗi mạng); không retry 4xx
        retry: (count, err) => count < 1 && (!isApiError(err) || err.status >= 500),
      },
    },
  });
}

function Bootstrap({ children }: { children: ReactNode }) {
  useAuthBootstrap();
  const qc = useQueryClient();
  // Khách vừa đăng nhập/đăng ký ⇒ dữ liệu đã cache theo quyền khách (khóa Pro, chưa có tiến độ) phải tải lại.
  useEffect(
    () => useAuthStore.subscribe((s, prev) => {
      if (prev.status === 'anonymous' && s.status === 'authenticated') void qc.invalidateQueries();
    }),
    [qc],
  );
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <Bootstrap>{children}</Bootstrap>
        <ToastHost />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
