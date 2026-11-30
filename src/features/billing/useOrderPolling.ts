import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { billingApi } from '@/api/billing';
import { isApiError } from '@/api/errors';
import type { Order } from '@/types/curriculum';

export const orderKey = (id: string | undefined) => ['order', id] as const;
export const isTerminal = (s: Order['status'] | undefined) => s === 'paid' || s === 'expired' || s === 'failed';

/** Làm mới mọi thứ phụ thuộc quyền Pro: hồ sơ (`me`), thống kê, danh sách/chi tiết bài, flashcard. */
export function invalidateEntitlementViews(qc: QueryClient) {
  for (const key of [['me'], ['lessons'], ['lesson'], ['flashcards']]) void qc.invalidateQueries({ queryKey: key });
}

/**
 * Polling `GET /orders/:id` mỗi 3 s tới khi `paid` / `expired` / `failed` (FE.md §8.4); lỗi tạm thời (503…) KHÔNG dừng polling,
 * 404 (không phải chủ đơn) thì dừng. Khi `paid`: gọi `onPaid` đúng một lần và làm mới các view phụ thuộc quyền —
 * rồi làm mới thêm lần nữa sau ~3 s vì content cache "không có quyền" tối đa 3 s (ARCHITECTURE §9.3).
 */
export function useOrderPolling(orderId: string | undefined, opts: { intervalMs?: number; onPaid?: (o: Order) => void; lagRetryMs?: number } = {}) {
  const { intervalMs = 3000, onPaid, lagRetryMs = 3000 } = opts;
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: orderKey(orderId),
    queryFn: () => billingApi.getOrder(orderId!),
    enabled: !!orderId,
    retry: false,
    staleTime: 0,
    refetchInterval: (query) => {
      if (isTerminal(query.state.data?.status)) return false;
      if (isApiError(query.state.error) && query.state.error.status === 404) return false;
      return intervalMs;
    },
  });
  const notified = useRef<string | null>(null);
  const status = q.data?.status;
  useEffect(() => {
    if (status !== 'paid' || !q.data || notified.current === q.data.id) return;
    notified.current = q.data.id;
    invalidateEntitlementViews(qc);
    setTimeout(() => invalidateEntitlementViews(qc), lagRetryMs);       // cố ý KHÔNG hủy khi unmount (modal đóng ngay khi paid)
    onPaid?.(q.data);
  }, [status, q.data, qc, onPaid, lagRetryMs]);
  return q;
}
