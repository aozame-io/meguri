/** Lists in texts: what lines are, the signs before them, HTML, and what a file of our own keeps. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { broken, guessed } from '../src/draw/text';
import { newShape } from '../src/file/fresh';
import { readHtml } from '../src/file/html';
import { writeHtml } from '../src/file/htmlWrite';
import { readDiagram, writeDiagram } from '../src/file/open';
import {
  carriedLooks,
  deeper,
  lineLooks,
  listBegun,
  listed,
  signsOf,
  withLineLooks,
  withList,
} from '../src/lists';
import {
  type Diagram,
  newDiagram,
  newPage,
  plain,
  richOf,
  TEXT_LOOK,
  type RichText,
} from '../src/model';
import { thingId } from './ids';

/** Each line with the sign before it, and how far in it is. */
const shown = (text: RichText): string[] => {
  const lines = plain(text).split('\n');
  return signsOf(lineLooks(text)).map(({ steps, sign = '-' }, i) =>
    `${String(steps)} ${sign} ${lines[i] ?? ''}`.trim(),
  );
};

/** A drawing with one shape that says it. */
function holding(text: RichText): Diagram {
  const page = newPage('One');
  const box = { x: 0, y: 0, width: 120, height: 60 };
  const shape = { ...newShape('rectangle', thingId(page.things[0]?.id ?? ''), box), text };
  return { ...newDiagram(), pages: [{ ...page, things: [...page.things, shape] }] };
}

describe('lines', () => {
  test('are what their first letter says, and an empty one at the end can be something else', () => {
    const looks = [{ list: 'dot' }, {}, { list: 'number', depth: 1 }, {}] as const;
    const text = withLineLooks([{ text: 'a\n\nb', bold: true }, { text: 'c\n' }], looks);
    expect(lineLooks(text)).toEqual([...looks]);
    expect(plain(text)).toBe('a\n\nbc\n');
    expect(withLineLooks(text, [])).toEqual([{ text: 'a\n\nb', bold: true }, { text: 'c\n' }]);
  });
  test('count at each depth, and begin again after a line of the text', () => {
    const number = { list: 'number' } as const;
    const inner = { list: 'number', depth: 1 } as const;
    const looks = [number, inner, inner, { depth: 1 }, number, inner, {}, number];
    expect(signsOf(looks).map(({ sign }) => sign)).toEqual([
      '1.',
      'a.',
      'b.',
      undefined,
      '2.',
      'a.',
      undefined,
      '1.',
    ]);
    const long = Array.from({ length: 28 }, () => inner);
    expect(signsOf(long).at(-1)?.sign).toBe('ab.');
    const third = Array.from({ length: 9 }, () => ({ ...number, depth: 2 }));
    expect(signsOf(third).at(-1)?.sign).toBe('ix.');
  });
  test('keep what they are while others are typed and deleted', () => {
    const looks = [{ list: 'dot' }, {}, { list: 'number' }] as const;
    expect(carriedLooks(looks, 'a\nb\nc', 'a\nxb\nc')).toEqual([...looks]);
    expect(carriedLooks(looks, 'a\nb\nc', 'a\nc')).toEqual([looks[0], looks[2]]);
    expect(carriedLooks(looks, 'a\nb\nc', 'ab\nc')).toEqual([looks[0], looks[2]]);
  });
  test('begin a list with what is typed, once', () => {
    expect(listBegun('a\n- ', [{}, {}], 4)).toEqual({ at: 2, looks: [{}, { list: 'dot' }] });
    expect(listBegun('1. ', [{}], 3)?.looks).toEqual([{ list: 'number' }]);
    expect(listBegun('- ', [{ list: 'dot' }], 2)).toBeUndefined();
    expect(listBegun('a - ', [{}], 4)).toBeUndefined();
  });
  test('go in and out, and back to what they were', () => {
    expect(deeper({ list: 'dot' }, 1)).toEqual({ list: 'dot', depth: 1 });
    expect(deeper({ list: 'dot' }, -1)).toEqual({ list: 'dot' });
    expect(deeper({}, 1)).toEqual({});
    expect(listed({ depth: 1 }, 'dot')).toEqual({ list: 'dot' });
    const text = richOf('a\nb');
    expect(withList(withList(text, 'dot'), undefined)).toEqual(text);
  });
});

describe('HTML', () => {
  test.each([
    ['<ol><li>a<ul><li>b</li></ul></li><li>c</li></ol>', ['1 1. a', '2 ◦ b', '1 2. c']],
    ['<ul>\n <li> a</li>\n <li><p>b</p></li>\n</ul>\nc', ['1 • a', '1 • b', '0 - c']],
    ['<ul><li>a<br>b</li><li></li></ul>', ['1 • a', '1 - b', '1 •']],
    ['<ul><ol><li>a</li></ol></ul>', ['2 a. a']],
  ])('%s', (html, lines) => {
    const text = readHtml(html);
    expect(shown(text)).toEqual(lines);
    expect(readHtml(writeHtml(text))).toEqual(text);
  });
  test('has every kind of line in its place', () => {
    const looks = [
      { list: 'number', depth: 2 },
      { list: 'dot' },
      { depth: 1 },
      {},
      { list: 'number' },
      { list: 'dot' },
    ] as const;
    const text = withLineLooks([{ text: 'a\nb\n' }, { text: 'c\nd\ne\nf', bold: true }], looks);
    expect(shown(readHtml(writeHtml(text)))).toEqual(shown(text));
  });
});

test('a list is drawn with its signs, and lines that go on are as far in', () => {
  const text = withList(richOf('One and two\nThree'), 'number');
  const lines = broken(text, TEXT_LOOK, guessed, 60);
  expect(lines.map(({ sign, indent }) => [sign?.text, indent])).toEqual([
    ['1.', 18],
    [undefined, 18],
    ['2.', 18],
  ]);
  expect(drawSvg(holding(text))).toContain('>2.<');
});

test.each(['json', 'drawio'] as const)('a file (%s) keeps lists', async (format) => {
  const text = withLineLooks(richOf('a\nb\nc'), [
    { list: 'dot' },
    { list: 'number', depth: 1 },
    {},
  ]);
  const read = await readDiagram(writeDiagram({ ...holding(text), format }));
  expect(shown(read.pages[0]?.things.at(-1)?.text ?? [])).toEqual(['1 • a', '2 a. b', '0 - c']);
});
