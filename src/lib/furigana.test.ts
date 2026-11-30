import { describe, expect, it } from 'vitest';
import { splitOkurigana } from './furigana';

describe('splitOkurigana (FE.md §11.4)', () => {
  it('食べる / たべる → ruby chỉ bọc 食', () => {
    expect(splitOkurigana('食べる', 'たべる')).toEqual({ prefix: '', base: '食', reading: 'た', suffix: 'べる' });
  });
  it('お金 / おかね → giữ お ở đầu', () => {
    expect(splitOkurigana('お金', 'おかね')).toEqual({ prefix: 'お', base: '金', reading: 'かね', suffix: '' });
  });
  it('余儀ない / よぎない', () => {
    expect(splitOkurigana('余儀ない', 'よぎない')).toEqual({ prefix: '', base: '余儀', reading: 'よぎ', suffix: 'ない' });
  });
  it('日本語 / にほんご → bọc cả từ', () => {
    expect(splitOkurigana('日本語', 'にほんご')).toEqual({ prefix: '', base: '日本語', reading: 'にほんご', suffix: '' });
  });
  it('toàn kana (ありがとう) → null', () => {
    expect(splitOkurigana('ありがとう', 'ありがとう')).toBeNull();
  });
  it('引き受ける / ひきうける → bọc cụm 引き受', () => {
    expect(splitOkurigana('引き受ける', 'ひきうける')).toEqual({ prefix: '', base: '引き受', reading: 'ひきう', suffix: 'ける' });
  });
  it('thiếu furigana → null', () => {
    expect(splitOkurigana('経験', '')).toBeNull();
  });
});
