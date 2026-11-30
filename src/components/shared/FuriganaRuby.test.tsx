import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FuriganaRuby } from './FuriganaRuby';

describe('FuriganaRuby', () => {
  it('gắn lang="ja" và ruby chỉ bọc phần kanji', () => {
    const { container } = render(<FuriganaRuby kanji="食べる" furigana="たべる" />);
    expect(container.querySelector('[lang="ja"]')).not.toBeNull();
    expect(container.querySelector('ruby')?.textContent).toBe('食た');
    expect(container.textContent).toBe('食たべる');
  });
  it('toàn kana → không có ruby nhưng vẫn lang="ja"', () => {
    const { container } = render(<FuriganaRuby kanji="ありがとう" furigana="ありがとう" />);
    expect(container.querySelector('ruby')).toBeNull();
    expect(container.querySelector('[lang="ja"]')).not.toBeNull();
  });
});
