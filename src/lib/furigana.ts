// FE.md §9.1 — tách Okurigana: 食べる + たべる => ruby chỉ bọc 食.
const isKana = (c: string) => /[぀-ゟ゠-ヿ]/.test(c);
const hasKanji = (s: string) => /[一-龯㐀-䶿]/.test(s);

export interface RubyParts {
  prefix: string;
  base: string;
  reading: string;
  suffix: string;
}

export function splitOkurigana(word: string, reading: string): RubyParts | null {
  if (!reading || word === reading || !hasKanji(word)) return null;
  let a = 0;
  while (a < word.length && a < reading.length && isKana(word[a]!) && word[a] === reading[a]) a++;
  let z = 0;
  while (
    z < word.length - a &&
    z < reading.length - a &&
    isKana(word[word.length - 1 - z]!) &&
    word[word.length - 1 - z] === reading[reading.length - 1 - z]
  )
    z++;
  const base = word.slice(a, word.length - z);
  if (!hasKanji(base)) return null;
  return {
    prefix: word.slice(0, a),
    base,
    reading: reading.slice(a, reading.length - z),
    suffix: word.slice(word.length - z),
  };
}
