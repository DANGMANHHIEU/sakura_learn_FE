import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, type LoginInput, type RegisterInput } from '@/api/auth';
import { refreshAccessToken } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/useAuthStore';
import type { Me } from '@/types/curriculum';

/** Khôi phục phiên khi mở app: thử refresh bằng cookie HttpOnly (token trong RAM mất khi F5). Chạy một lần. */
export function useAuthBootstrap() {
  const status = useAuthStore((s) => s.status);
  useEffect(() => {
    if (useAuthStore.getState().status !== 'unknown') return;
    void refreshAccessToken().then((t) => {
      if (!t) useAuthStore.getState().setAnonymous();
    });
  }, [status]);
}

export function useMe() {
  const authed = useAuthStore((s) => s.status === 'authenticated');
  return useQuery<Me>({ queryKey: queryKeys.me, queryFn: authApi.me, enabled: authed, staleTime: 30_000 });
}

/** Khách = đã kiểm tra phiên xong và KHÔNG đăng nhập (học thử: không lưu tiến độ, không XP). */
export const useIsGuest = () => useAuthStore((s) => s.status === 'anonymous');

/** Link tới trang đăng nhập/đăng ký, quay lại đúng chỗ đang học sau khi xong. */
export const authHref = (page: 'login' | 'register', next: string) => `/${page}?next=${encodeURIComponent(next)}`;

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const { accessToken } = await authApi.login(input);
      useAuthStore.getState().setSession(accessToken);
      return qc.fetchQuery({ queryKey: queryKeys.me, queryFn: authApi.me, staleTime: 0 });
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const { accessToken } = await authApi.register(input);
      useAuthStore.getState().setSession(accessToken);
      return qc.fetchQuery({ queryKey: queryKeys.me, queryFn: authApi.me, staleTime: 0 });
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await authApi.logout();
      } finally {
        useAuthStore.getState().clearSession();
        qc.clear(); // FE.md §7
      }
    },
  });
}
