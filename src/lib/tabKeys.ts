import type { KeyboardEvent } from 'react';

/**
 * Mẫu WAI-ARIA tablist (roving tabindex): ←/→ chuyển tab (vòng tròn), Home/End về đầu/cuối; chuyển cả FOCUS lên tab mới.
 * `tabId(item)` trả id DOM của nút tab để focus sau khi chọn.
 */
export function handleTabKeys<T>(e: KeyboardEvent, items: readonly T[], current: T, select: (t: T) => void, tabId: (t: T) => string) {
  const i = items.indexOf(current);
  let next: T | undefined;
  if (e.key === 'ArrowRight') next = items[(i + 1) % items.length];
  else if (e.key === 'ArrowLeft') next = items[(i + items.length - 1) % items.length];
  else if (e.key === 'Home') next = items[0];
  else if (e.key === 'End') next = items[items.length - 1];
  if (next === undefined) return;
  e.preventDefault();
  select(next);
  requestAnimationFrame(() => document.getElementById(tabId(next as T))?.focus());
}
