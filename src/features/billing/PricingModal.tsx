import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Crown, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { billingApi } from '@/api/billing';
import { describeError, isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMe } from '@/features/auth/useAuth';
import { QueryErrorPanel } from '@/features/curriculum/QueryErrorPanel';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/useToastStore';
import type { Order, Plan } from '@/types/curriculum';
import { CheckoutPanel, formatVnd } from './CheckoutPanel';
import { invalidateEntitlementViews } from './useOrderPolling';

/** Bảng giá + thanh toán (route modal `/pricing`, FE.md §8.4). */
export function PricingModal() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const { data: me } = useMe();
  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: billingApi.plans, staleTime: 5 * 60_000 });
  const [checkout, setCheckout] = useState<{ order: Order; plan: Plan } | null>(null);
  const [blockedUntil, setBlockedUntil] = useState(0);        // 429: khóa nút tới Retry-After
  const [now, setNow] = useState(() => Date.now());
  const close = () => navigate({ pathname: '/', search });

  useEffect(() => {
    if (blockedUntil <= Date.now()) return;
    const id = setInterval(() => { setNow(Date.now()); if (Date.now() >= blockedUntil) clearInterval(id); }, 500);
    return () => clearInterval(id);
  }, [blockedUntil]);
  const blockedFor = Math.max(0, Math.ceil((blockedUntil - now) / 1000));

  const create = useMutation({
    mutationFn: (plan: Plan) => billingApi.createOrder(plan.id).then((order) => ({ order, plan })),
    onSuccess: (r) => setCheckout(r),
    onError: (e) => {
      if (isApiError(e) && e.code === 'RATE_LIMITED') {
        setBlockedUntil(Date.now() + (e.retryAfterSeconds ?? 60) * 1000);
        setNow(Date.now());
      }
      toast(isApiError(e) && e.code === 'PLAN_NOT_PURCHASABLE' ? 'Gói này hiện không thể mua.' : describeError(e), 'error');
    },
  });

  const downgrade = useMutation({
    mutationFn: billingApi.devDowngrade,
    onSuccess: () => { toast('Đã chuyển về Học thử (dev).', 'info'); invalidateEntitlementViews(qc); },
    onError: (e) => toast(describeError(e), 'error'),
  });

  const isPro = me?.subscription.tier === 'pro';
  const locked = blockedFor > 0;

  return (
    <Modal title="Nâng cấp Sakura Pro" onClose={close} footer={<Button variant="secondary" onClick={close}>Đóng</Button>}>
      <p className="mb-4 text-sm font-semibold text-slate-700">
        Gói hiện tại:{' '}
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', isPro ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700')}>
          {isPro ? `Hội viên Sakura Pro${me?.subscription.endsAt ? ` (đến ${new Date(me.subscription.endsAt).toLocaleDateString('vi-VN')})` : ''}` : 'Bản Học Thử (Miễn phí)'}
        </span>
      </p>

      {checkout ? (
        <CheckoutPanel
          order={checkout.order}
          planName={checkout.plan.name}
          recreating={create.isPending}
          onBack={() => setCheckout(null)}
          onRecreate={() => create.mutate(checkout.plan)}
          onPaid={close}
        />
      ) : plans.isPending ? (
        <div role="status" className="grid gap-3 sm:grid-cols-3"><span className="sr-only">Đang tải bảng giá…</span><Skeleton className="h-64" /><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      ) : plans.isError ? (
        <QueryErrorPanel error={plans.error} onRetry={() => void plans.refetch()} retrying={plans.isFetching} />
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-3">
            {plans.data.map((p) => (
              <li key={p.id}>
                <article aria-label={p.name} className={cn('flex h-full flex-col rounded-2xl border bg-white p-4', p.badge ? 'border-torii shadow-card' : 'border-slate-200')}>
                  {p.badge && <span className="mb-2 inline-flex w-fit items-center gap-1 rounded-full bg-torii px-2 py-0.5 text-xs font-bold text-white"><Crown aria-hidden="true" size={12} /> {p.badge}</span>}
                  <h3 className="text-base font-extrabold text-slate-900">{p.name}</h3>
                  <p className="mt-1 text-2xl font-black text-slate-900">{formatVnd(p.priceVnd)}<span className="ml-1 text-xs font-semibold text-slate-500">{p.periodLabel}</span></p>
                  {p.description && <p className="mt-1 text-xs text-slate-600">{p.description}</p>}
                  <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                    {p.features.map((f) => (
                      <li key={f.text} className={cn('flex items-start gap-2', f.included ? 'text-slate-800' : 'text-slate-500 line-through')}>
                        {f.included ? <Check aria-label="Có" size={14} className="mt-0.5 shrink-0 text-emerald-600" /> : <X aria-label="Không" size={14} className="mt-0.5 shrink-0" />}
                        {f.text}
                      </li>
                    ))}
                  </ul>
                  {p.purchasable && (
                    <Button className="mt-4" disabled={locked} loading={create.isPending && create.variables?.id === p.id} onClick={() => create.mutate(p)}>
                      {locked ? `Thử lại sau ${blockedFor}s` : isPro ? 'Gia hạn gói này' : 'Chọn gói này'}
                      <span className="sr-only"> — {p.name}</span>
                    </Button>
                  )}
                </article>
              </li>
            ))}
          </ul>
          {import.meta.env.DEV && (
            <div className="mt-4 text-right">
              <Button variant="ghost" loading={downgrade.isPending} onClick={() => downgrade.mutate()} title="Chỉ có ở môi trường dev">Chuyển về Học thử (dev)</Button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
