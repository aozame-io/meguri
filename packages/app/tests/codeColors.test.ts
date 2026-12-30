/** The colors of code in the files of a folder. */
import { describe, expect, test } from 'bun:test';

import { languageOf, movedAlong, type Colored } from '../src/codeColors';
import { readColors } from '../src/codeReader';

const partsOf = (text: string, colors: readonly Colored[]): readonly string[] =>
  colors.map(({ from, to, hue }) => `${hue}: ${text.slice(from, to)}`);

describe('code', () => {
  test('is colored letter on letter, also with signs of HTML and one language in another', () => {
    // oxlint-disable-next-line no-template-curly-in-string -- it is the code that is read
    const script = 'const a = "<b> & \'c\'"; // 予約 😀\nif (a < 10) go(`n ${a}`);';
    expect(partsOf(script, readColors(script, 'typescript'))).toEqual([
      'keyword: const',
      `string: "<b> & 'c'"`,
      'comment: // 予約 😀',
      'keyword: if',
      'number: 10',
      'attr: go',
      'string: `n ',
      'string: `',
    ]);
    const page = '<style>p { color: red; }</style>\n<p class="a">&amp;</p>';
    const parts = partsOf(page, readColors(page, 'xml'));
    ['attr: color', 'attr: class', 'string: "a"', 'number: &amp;'].forEach((part) => {
      expect(parts).toContain(part);
    });
  });

  test('has a language by the name of the file, unless coloring it would be slow', () => {
    const names = ['a.TS', 'Dockerfile', '.env', 'memo.txt', 'LICENSE'];
    expect(names.map((name) => languageOf(name, 'a'))).toEqual([
      'typescript',
      'dockerfile',
      'bash',
      undefined,
      undefined,
    ]);
    expect(languageOf('a.ts', 'a\n'.repeat(50_001))).toBeUndefined();
    expect(languageOf('a.js', 'a'.repeat(2000))).toBeUndefined();
    // Each is one that can be read
    const ends =
      'sh c cpp cs css diff go ini java js json kt md php ps1 py rb rs scss sql swift html yml';
    ends.split(' ').forEach((end) => {
      expect(readColors('a', languageOf(`a.${end}`, 'a') ?? '')).toBeArray();
    });
  });

  test('keeps its colors while it is typed', () => {
    const before = 'let a = "one"; // two';
    const colors = readColors(before, 'typescript');
    const inside = 'let a = "on more e"; // two';
    expect(partsOf(inside, movedAlong(colors, before, inside))).toEqual([
      'keyword: let',
      'string: "on more e"',
      'comment: // two',
    ]);
    const without = 'let a = two';
    expect(partsOf(without, movedAlong(colors, before, without))).toEqual([
      'keyword: let',
      'comment: two',
    ]);
    expect(movedAlong(colors, before, '')).toEqual([]);
  });
});
