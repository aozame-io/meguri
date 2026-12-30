/** Texts from edge to edge, in smaller letters or cut where there is no room, and what files keep of it. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { broken, type Measure } from '../src/draw/text';
import { heightOf, type TextLine } from '../src/draw/textLines';
import { linesInRoom } from '../src/draw/textRoom';
import { cssOfShape } from '../src/editor/css';
import { withTextLook } from '../src/editor/edits';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, newPage, richOf, TEXT_LOOK, type Diagram, type TextLook } from '../src/model';
import { NO_STYLES } from '../src/style';
import { cased, fontStyle, soundAxes, soundForms } from '../src/textFlow';
import { thingId } from './ids';

/** Each letter is as wide as the text is large. */
const square: Measure = (text, { size }) => text.length * size;
const lookWith = (change: Partial<TextLook>): TextLook => ({
  ...TEXT_LOOK,
  size: 10,
  lineHeight: 1,
  ...change,
});
const said = (lines: readonly TextLine[]): string[] =>
  lines.map(({ pieces }) => pieces.map(({ text }) => text).join(''));
const inRoom = (text: string, width: number, height: number, change: Partial<TextLook>) =>
  linesInRoom({ text: richOf(text), look: lookWith(change) }, { width, height }, square);

describe('from edge to edge', () => {
  test('all lines but the last of a paragraph are as wide as there is room', () => {
    const lines = broken(richOf('ab cd ef gh\nij'), lookWith({ justified: true }), square, 90);
    expect(said(lines)).toEqual(['ab cd ef', 'gh', 'ij']);
    expect(lines.map(({ width }) => width)).toEqual([90, 20, 20]);
    expect(lines[0]?.pieces.map(({ width }) => width)).toEqual([35, 35, 20]);
  });
  test('Japanese letters stand apart by themselves', () => {
    const lines = broken(richOf('あいうえおか'), lookWith({ justified: true }), square, 46);
    expect(lines[0]).toMatchObject({ width: 46, isSpread: true });
    expect(lines[0]?.pieces).toHaveLength(4);
  });
  test('one word alone stays as it is', () => {
    const lines = broken(richOf('abc defghi'), lookWith({ justified: true }), square, 65);
    expect(lines[0]).toMatchObject({ width: 30, isSpread: false });
  });
});

test('letters are shown in another case and stay as they were typed', () => {
  const shown = (letterCase: TextLook['letterCase']): string[] =>
    said(
      broken(
        [{ text: "it's Mc" }, { text: 'gee ok', bold: true }],
        lookWith({ letterCase }),
        square,
      ),
    );
  expect(shown('upper')).toEqual(["IT'S MCGEE OK"]);
  expect(shown('lower')).toEqual(["it's mcgee ok"]);
  expect(shown('title')).toEqual(["It's Mcgee Ok"]);
  expect(cased('élan', 'title', false)).toBe('Élan');
});

test('there is room between paragraphs, but not between the lines of one', () => {
  const lines = broken(richOf('ab cd\nef'), lookWith({ paragraphGap: 6 }), square, 20);
  expect(lines.map(({ height }) => height)).toEqual([10, 10, 16]);
  expect(lines[2]?.base).toBeCloseTo(6 + 8.5);
});

test('the first line of each paragraph begins farther in, and has less room', () => {
  const lines = broken(richOf('ab cd ef\ngh'), lookWith({ firstIndent: 20 }), square, 50);
  expect(said(lines)).toEqual(['ab', 'cd ef', 'gh']);
  expect(lines.map(({ indent }) => indent)).toEqual([20, 0, 20]);
});
test('lines of like length are no more than before, for each paragraph', () => {
  const long = richOf('ab cd ef gh\nij');
  expect(said(broken(long, lookWith({}), square, 85))).toEqual(['ab cd ef', 'gh', 'ij']);
  expect(said(broken(long, lookWith({ evened: true }), square, 85))).toEqual([
    'ab cd',
    'ef gh',
    'ij',
  ]);
});
test('a trimmed text is as high as from its capitals to its feet', () => {
  const lines = broken(richOf('ab\ncd'), lookWith({ trimmed: true, lineHeight: 2 }), square);
  expect(heightOf(lines)).toBeCloseTo(20 + 7.2);
  expect(lines[0]?.base).toBeCloseTo(7.2);
  expect(heightOf(broken(richOf('ab'), lookWith({ trimmed: true }), square))).toBeCloseTo(7.2);
});
test('only names and numbers of a font reach the CSS', () => {
  expect(soundForms('tnum tnum "x" ;} -liga toolong')).toBe('tnum -liga');
  expect(soundAxes('wdth 80; slnt -5 url(x) abcd e')).toBe('wdth 80, slnt -5');
  expect(fontStyle({ letterForms: 'tnum -liga', axes: 'wdth 80' })).toBe(
    'font-feature-settings: "tnum", "liga" 0; font-variation-settings: "wdth" 80',
  );
});

describe('a text without room', () => {
  test('gets smaller letters, as large as they can be', () => {
    const { look, lines } = inRoom('ab cd ef gh', 50, 20, { long: 'shrink' });
    expect(look.size).toBe(10);
    expect(heightOf(lines)).toBe(20);
    const small = inRoom('ab cd ef gh', 50, 10, { long: 'shrink' });
    expect(small.look.size).toBe(5);
    expect(said(small.lines)).toEqual(['ab cd ef', 'gh']);
  });
  test('gets smaller letters where its lines do not wrap', () => {
    expect(inRoom('abcdefghij', 50, 40, { long: 'shrink', wraps: false }).look.size).toBe(5);
  });
  test('letters with a size of their own get smaller with the others', () => {
    const text = [{ text: 'ab', size: 20 }, { text: 'cd' }];
    const { lines, look } = linesInRoom(
      { text, look: lookWith({ long: 'shrink', wraps: false }) },
      { width: 30, height: 40 },
      square,
    );
    expect(look.size).toBe(5);
    expect(lines[0]?.pieces.map(({ size }) => size)).toEqual([10, 5]);
  });
  test('ends with dots', () => {
    expect(said(inRoom('ab cd ef gh', 50, 10, { long: 'cut' }).lines)).toEqual(['ab c…']);
    expect(said(inRoom('ab cd ef gh', 50, 20, { long: 'cut' }).lines)).toEqual(['ab cd', 'ef gh']);
    const three = inRoom('ab cd ef gh ij', 50, 90, { long: 'cut', maxLines: 2 }).lines;
    expect(said(three)).toEqual(['ab cd', 'ef g…']);
    expect(said(inRoom('abcdefghij', 50, 90, { long: 'cut', wraps: false }).lines)).toEqual([
      'abcd…',
    ]);
  });
  test('stands over the edge if nothing else is said', () => {
    expect(said(inRoom('ab cd ef gh', 50, 10, {}).lines)).toEqual(['ab cd', 'ef gh']);
  });
});

/** A drawing with one shape whose text looks so. */
function holding(change: Partial<TextLook>): Diagram {
  const page = newPage('One');
  const box = { x: 0, y: 0, width: 120, height: 60 };
  const shape = {
    ...newShape('rectangle', thingId(page.things[0]?.id ?? ''), box),
    id: thingId('a'),
    text: richOf('hi'),
  };
  const next = { ...page, things: [...page.things, shape] };
  return { ...newDiagram(), pages: [withTextLook(next, ['a'], change)] };
}
const shapeIn = ({ pages: [page] }: Diagram) => {
  const found = page?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};

test('both kinds of files keep it, and say nothing of a usual text', async () => {
  const change = {
    justified: true,
    letterCase: 'title',
    underlineAs: 'wavy',
    paragraphGap: 7.5,
    long: 'cut',
    maxLines: 3,
    weight: 300,
    firstIndent: 12,
    evened: true,
    trimmed: true,
    underlineThick: 3,
    underlineBelow: -1.5,
    underlineColor: '#ff0000',
    letterForms: 'tnum -liga ss01',
    axes: 'wdth 80, slnt -5.5',
  } as const;
  const formats = ['json', 'drawio'] as const;
  const read = await Promise.all(
    formats.map(async (format) =>
      shapeIn(await readDiagram(writeDiagram(holding(change), format))),
    ),
  );
  read.forEach(({ textLook }) => expect(textLook).toMatchObject(change));
  formats.forEach((format) => {
    // Without the ids, which are made of any letters
    const written = writeDiagram(holding({}), format).replaceAll(
      /\b(?:id|parent)="[^"]*"|"(?:id|parent)":\s*"[^"]*"/gu,
      '',
    );
    expect(written).not.toMatch(/justif|case|underlineAs|meguriUnderline|gap|long|maxLines/iu);
  });
});

test('the CSS of a shape says it', () => {
  const [page] = holding({ justified: true, letterCase: 'upper', long: 'cut', maxLines: 2 }).pages;
  const scene = page && sceneOf(page, { measure: square, live: false });
  const placed = scene?.placed.get(thingId('a'));
  if (scene === undefined || placed === undefined) throw new Error('not drawn');
  const css = cssOfShape(placed, { family: scene.family, styles: NO_STYLES });
  expect(css).toContain('text-align: justify');
  expect(css).toContain('text-transform: uppercase');
  expect(css).toContain('-webkit-line-clamp: 2');
});
