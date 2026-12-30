/** Texts that go along a line: around shapes, on lines, and in files. */
import { describe, expect, test } from 'bun:test';

import { guideAround, guideOn, lettersAlong } from '../src/draw/along';
import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { boundsWithTexts } from '../src/draw/textBounds';
import { readDiagram, writeDiagram } from '../src/file/open';
import { TEXT_LOOK, richOf, type Diagram, type TextLook } from '../src/model';
import { ellipse, open } from '../src/shapes/path';
import { soundFlow } from '../src/textFlow';
import { thingId } from './ids';
import { pageOf, shape } from './playSamples';

/** Each letter is 10 wide. */
const measure = (text: string): number => text.length * 10;
const look = (more: Partial<TextLook> = {}): TextLook => ({
  ...TEXT_LOOK,
  size: 10,
  align: 'center',
  along: 0.5,
  alongAway: 0,
  ...more,
});
const numbers = (transform: string): number[] =>
  (transform.match(/-?[\d.]+/gu) ?? []).map((one) => Math.round(Number(one)));
type Guide = Parameters<typeof lettersAlong>[2];
const placed = (
  text: string,
  guide: Guide | undefined,
  more?: Partial<TextLook>,
): (string | number)[][] =>
  guide === undefined
    ? []
    : // oxlint-disable-next-line oxc/no-map-spread -- a list of its own for each letter reads best in a test
      lettersAlong(richOf(text), look(more), guide, measure).map(({ text: letter, transform }) => [
        letter,
        ...numbers(transform),
      ]);
const flat = guideOn([
  { x: 0, y: 0 },
  { x: 100, y: 0 },
]);
const ring = guideAround(ellipse(0, 0, 200, 200), { width: 200, height: 200 });

describe('letters', () => {
  test('stand beside each other around the place, at its beginning or its end', () => {
    expect(placed('ab', flat)).toEqual([
      ['a', 45, 0, 0, 0, 0],
      ['b', 55, 0, 0, 0, 0],
    ]);
    expect(placed('ab', flat, { along: 0, align: 'left' }).map(([, x]) => x)).toEqual([5, 15]);
    expect(placed('ab', flat, { along: 1, align: 'right' }).map(([, x]) => x)).toEqual([85, 95]);
  });
  test('go on straight beyond the end, and are one line with a space for each break', () => {
    expect(placed('ab', flat, { along: 1, align: 'left' }).map(([, x]) => x)).toEqual([105, 115]);
    expect(placed('a\nb', flat).map(([letter, x]) => [letter, x])).toEqual([
      ['a', 40],
      ['b', 60],
    ]);
  });
  test('have the room between them and the distance to the line', () => {
    expect(placed('ab', flat, { letterSpacing: 10, alongAway: 7 })).toEqual([
      ['a', 40, 0, 0, 0, -7],
      ['b', 60, 0, 0, 0, -7],
    ]);
  });
  test('can be read on a line that goes back, and stand below it on the other side', () => {
    const back = guideOn([
      { x: 100, y: 0 },
      { x: 0, y: 0 },
    ]);
    expect(placed('ab', back, { along: 0.2 }).map((one) => [one[1], one[3]])).toEqual([
      [75, 0],
      [85, 0],
    ]);
    expect(placed('a', flat, { alongOther: true, alongAway: 3 })).toEqual([['a', 50, 0, 0, 0, 10]]);
  });
  test('go around a form: over the top of it halfway, and inside of it the other way', () => {
    const [[, x, y, turn] = []] = placed('a', ring);
    expect([x, y, turn]).toEqual([100, 0, 0]);
    const [[, x2, y2, turn2] = []] = placed('a', ring, { along: 0, alongOther: true });
    expect([x2, y2, turn2]).toEqual([100, 200, 0]);
    // Over the place where the line begins again
    expect(placed('aaaa', ring, { along: 0 }).map((one) => one[2])).toEqual([199, 200, 200, 199]);
  });
  test('are none where there is no line', () => {
    expect(guideAround(open([5, 5]), { width: 0, height: 0 })).toBeUndefined();
    expect(placed('a', guideOn([]))).toEqual([]);
    expect(placed('a', guideOn([{ x: 1, y: 1 }]))).toEqual([]);
  });
});

const diagram = (more: Partial<TextLook> = {}): Diagram => ({
  pages: [
    pageOf(
      shape(thingId('a'), 0, {
        shape: 'ellipse',
        box: { x: 0, y: 0, width: 200, height: 200 },
        text: richOf('Hello'),
        textLook: look(more),
      }),
    ),
  ],
  kept: undefined,
});
test('a drawing has a place for each letter, and room for them', () => {
  const svg = drawSvg(diagram(), { measure });
  expect(svg.match(/<text /gu)).toHaveLength(5);
  const [page] = diagram({ alongAway: 20 }).pages;
  const box = page && boundsWithTexts(sceneOf(page, { measure, live: false }), measure);
  expect(box?.y).toBeLessThan(-29);
});
test('what is asked for stays within limits', () => {
  expect(soundFlow({ along: 9, alongAway: 1e9, alongOther: false })).toEqual({
    along: 1,
    alongAway: 1000,
  });
  expect(soundFlow({ alongAway: 5, alongOther: true })).toEqual({});
});
test.each(['drawio', 'json'] as const)('files keep it: %s', async (format) => {
  const back = await readDiagram(
    writeDiagram(diagram({ along: 0.25, alongAway: -6, alongOther: true }), format),
  );
  const found = back.pages[0]?.things.find((thing) => thing.kind === 'shape');
  expect(found?.kind === 'shape' && found.textLook).toMatchObject({
    along: 0.25,
    alongAway: -6,
    alongOther: true,
  });
});
