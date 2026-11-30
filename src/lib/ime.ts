import type { KeyboardEvent } from 'react';

/** Enter dùng để chốt chữ khi gõ IME (FE.md §9.3); Safari phát keyCode 229 sau compositionend. */
export const isImeEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229);
