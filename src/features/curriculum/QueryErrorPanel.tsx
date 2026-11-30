import { useEffect, useState } from 'react';
import { describeError, isApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';

/**
 * Lỗi tải dữ liệu: 503 DEPENDENCY_UNAVAILABLE / 429 RATE_LIMITED / lỗi mạng ⇒ thông điệp + nút Thử lại
 * (429: khóa nút trong thời gian chờ `Retry-After` — FE.md §10.2).
 */
export function QueryErrorPanel({ error, onRetry, retrying }: { error: unknown; onRetry: () => void; retrying?: boolean }) {
  const wait = isApiError(error) && error.code === 'RATE_LIMITED' ? error.retryAfterSeconds ?? 0 : 0;
  const [left, setLeft] = useState(wait);
  useEffect(() => {
    setLeft(wait);
    if (wait <= 0) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [wait, error]);

  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
      <p className="font-semibold">{describeError(error)}</p>
      <Button variant="secondary" className="mt-3" loading={retrying} disabled={left > 0} onClick={onRetry}>
        {left > 0 ? `Thử lại sau ${left}s` : 'Thử lại'}
      </Button>
    </div>
  );
}
