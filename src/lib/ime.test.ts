import type { KeyboardEvent } from 'react';
import { describe, expect, it } from 'vitest';
import { isImeEnter } from './ime';

const ev = (o: { key: string; isComposing?: boolean; keyCode?: number }) =>
  ({ key: o.key, keyCode: o.keyCode ?? 13, nativeEvent: { isComposing: o.isComposing ?? false } }) as unknown as KeyboardEvent;

describe('isImeEnter', () => {
  it('Enter khi đang composing', () => expect(isImeEnter(ev({ key: 'Enter', isComposing: true }))).toBe(true));
  it('Enter keyCode 229 (Safari)', () => expect(isImeEnter(ev({ key: 'Enter', keyCode: 229 }))).toBe(true));
  it('Enter thường', () => expect(isImeEnter(ev({ key: 'Enter' }))).toBe(false));
  it('phím khác', () => expect(isImeEnter(ev({ key: 'a', isComposing: true }))).toBe(false));
});
