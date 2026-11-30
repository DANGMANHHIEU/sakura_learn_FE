import { useEffect, useState } from 'react';

/** Giá trị trễ {@code ms} mili-giây (ô tìm kiếm admin: 300 ms, lọc ở BE — FE.md §8.2). */
export function useDebouncedValue<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
