import type { Order, Plan } from '@/types/curriculum';
import { api } from './client';

export const billingApi = {
  plans: () => api.get<Plan[]>('/plans'),
  /** 201 = đơn mới; 200 = đơn pending còn hạn đã có (idempotent theo (user, plan)). */
  createOrder: (planId: string) => api.post<Order>('/orders', { planId }),
  getOrder: (id: string) => api.get<Order>(`/orders/${id}`),
  /** CHỈ dev (import.meta.env.DEV): BE profile dev đi qua đúng đường xử lý webhook. */
  devMarkPaid: (id: string) => api.post<{ result: string }>(`/dev/orders/${id}/mark-paid`),
  devDowngrade: () => api.post<{ canceled: number }>('/dev/me/downgrade'),
};
