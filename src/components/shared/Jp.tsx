import type { HTMLAttributes } from 'react';

/** Mọi chữ Nhật phải có lang="ja" (FE.md §3.2). */
export function Jp({ className = '', ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span lang="ja" className={`font-jp ${className}`} {...rest} />;
}
