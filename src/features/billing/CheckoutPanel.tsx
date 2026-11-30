import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { billingApi } from '@/api/billing';
import { describeError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { useToastStore } from '@/stores/useToastStore';
import type { Order } from '@/types/curriculum';
import { formatMmSs, useCountdown } from './useCountdown';
import { isTerminal, orderKey, useOrderPolling } from './useOrderPolling';

export const formatVnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)}đ`;

interface Props {
  order: Order;
  planName: string;
  onBack: () => void;
  onRecreate: () => void;
  recreating?: boolean;
  onPaid: () => void;
}

/** Thanh toán chuyển khoản (FE.md §8.4): QR, số tiền, nội dung CK (copy), đếm ngược tới hạn đơn, trạng thái, polling. */
export function CheckoutPanel({ order, planName, onBack, onRecreate, recreating, onPaid }: Props) {
  const toast = useToastStore((s) => s.push);
  const qc = useQueryClient();
  const polled = useOrderPolling(order.id, { onPaid: () => { toast('🎉 Thanh toán thành công! Gói Pro đang được kích hoạt…', 'success'); onPaid(); } });
  const current = polled.data ?? order;
  const left = useCountdown(order.expiresAt);
  const expired = current.status === 'expired' || current.status === 'failed' || (current.status === 'pending' && left === 0);
  const markPaid = useMutation({
    mutationFn: () => billingApi.devMarkPaid(order.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: orderKey(order.id) }),
    onError: (e) => toast(describeError(e), 'error'),
  });
  const [copied, setCopied] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current.transferContent);
      setCopied(true);
      toast('Đã sao chép nội dung chuyển khoản.', 'success');
    } catch {
      toast('Không sao chép được — hãy chọn và sao chép thủ công.', 'error');
    }
  };

  return (
    <section aria-label="Thanh toán" className="space-y-4">
      <p className="text-sm text-slate-700">Gói: <b>{planName}</b></p>
      {current.status === 'paid' ? (
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-center font-bold text-emerald-900">✅ Đã thanh toán — cảm ơn bạn!</p>
      ) : expired ? (
        <div role="alert" className="rounded-xl bg-rose-50 p-4 text-center">
          <p className="font-bold text-rose-900">Đơn hàng đã hết hạn.</p>
          <p className="mt-1 text-sm text-rose-800">Đừng chuyển khoản vào mã này nữa. Hãy tạo mã mới.</p>
          <Button className="mt-3" loading={recreating} onClick={onRecreate}>Tạo lại mã</Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
            {qrFailed ? (
              <p className="text-sm text-slate-600">Không tải được mã QR — hãy chuyển khoản thủ công theo thông tin bên cạnh.</p>
            ) : (
              <img src={current.qrImageUrl} alt="Mã QR chuyển khoản" onError={() => setQrFailed(true)} className="max-h-64 w-full object-contain" />
            )}
          </div>
          <div>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-slate-500">Số tiền</dt><dd data-testid="amount" className="text-xl font-black text-slate-900">{formatVnd(current.amountVnd)}</dd></div>
            <div>
              <dt className="text-slate-500">Nội dung chuyển khoản (nhập đúng, không thêm dấu cách)</dt>
              <dd className="flex items-center gap-2">
                <code data-testid="transfer-content" className="rounded bg-slate-100 px-2 py-1 font-mono text-base font-bold">{current.transferContent}</code>
                <Button variant="secondary" onClick={() => void copy()} aria-label="Sao chép nội dung chuyển khoản"><Copy aria-hidden="true" size={14} /> {copied ? 'Đã chép' : 'Sao chép'}</Button>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Mã hết hạn sau</dt>
              <dd className="font-mono text-lg font-bold text-torii"><span data-testid="countdown" role="timer" aria-live="off">{left === null ? '—' : formatMmSs(left)}</span></dd>
            </div>
          </dl>
          <p role="status" className="mt-3 flex items-center gap-2 text-sm text-slate-600">
            <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> Đang chờ thanh toán… (tự động cập nhật)
          </p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>← Chọn gói khác</Button>
        {import.meta.env.DEV && !isTerminal(current.status) && (
          <Button variant="secondary" loading={markPaid.isPending} onClick={() => markPaid.mutate()} title="Chỉ có ở môi trường dev">
            Giả lập đã thanh toán (dev)
          </Button>
        )}
      </div>
    </section>
  );
}
