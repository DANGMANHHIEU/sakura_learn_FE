import { useEffect, useState } from 'react';

/** Số giây còn lại tới `target` (ISO); cập nhật mỗi giây, dừng ở 0. `null` nếu chưa có mốc. */
export function useCountdown(target: string | undefined): number | null {
  const calc = () => (target ? Math.max(0, Math.ceil((Date.parse(target) - Date.now()) / 1000)) : null);
  const [left, setLeft] = useState<number | null>(calc);
  useEffect(() => {
    setLeft(calc());
    if (!target) return;
    const id = setInterval(() => {
      const v = calc();
      setLeft(v);
      if (v === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return left;
}

export const formatMmSs = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
