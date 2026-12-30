/** More shadows, shadows inside, blurs and grain, and colors that mix: how they are drawn, and what files and CSS say of them. */
import { describe, expect, test } from 'bun:test';

import { assert, constantFrom, double, property, record } from 'fast-check';

import { Color, sure } from '../src/brands';
import { drawHtml } from '../src/draw/html';
import { sceneOf } from '../src/draw/scene';
import { changedSince } from '../src/draw/sceneStep';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { boundsWithTexts } from '../src/draw/textBounds';
import { cssOfShape } from '../src/editor/css';
import {
  castReach,
  EFFECT_KINDS,
  EFFECTS,
  MIXES,
  MOST_EFFECTS,
  soundEffects,
  type Effect,
} from '../src/effects';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { LOOK, newDiagram, newPage, type Diagram, type Look, type Shape } from '../src/model';
import { NO_STYLES } from '../src/style';
import { thingId } from './ids';
import { cells, fileOf, vertex } from './samples';

const BOX = { x: 0, y: 0, width: 200, height: 100 };
const page = newPage('One');
const shaped = (look: Partial<Look>, kind = 'rectangle', more: Partial<Shape> = {}): Shape => {
  const made = newShape(kind, thingId(page.things[0]?.id ?? ''), BOX);
  return { ...made, id: thingId('a'), ...more, look: { ...made.look, ...look } };
};
const holding = (...shapes: Shape[]): Diagram => ({
  ...newDiagram(),
  pages: [{ ...page, things: [...page.things, ...shapes] }],
});
const drawn = (look: Partial<Look>, kind?: string): string => drawSvg(holding(shaped(look, kind)));
const cssOf = (look: Partial<Look>): string => {
  const [first = page] = holding(shaped(look)).pages;
  const scene = sceneOf(first, { measure: guessed, live: false });
  const placed = scene.placed.get(thingId('a'));
  if (placed === undefined) throw new Error('not placed');
  return cssOfShape(placed, { family: scene.family, styles: NO_STYLES });
};
const { shadow, inner, blur } = EFFECTS;

const number = (min: number, max: number) => double({ min, max, noNaN: true });
const anyEffect = record({
  as: constantFrom(...EFFECT_KINDS),
  color: constantFrom<Color[]>('#ff0000', sure(Color, 'rgb(1 2 3)')),
  opacity: number(-1, 2),
  x: number(-500, 500),
  y: number(-500, 500),
  blur: number(-5, 500),
  spread: number(-500, 500),
});

describe('drawing', () => {
  test('shadows lie behind the shape and those inside before it, the first on top', () => {
    const svg = drawn({
      fill: '#abcdef',
      effects: [
        { ...shadow, color: '#111111' },
        { ...shadow, color: '#222222' },
        { ...inner, color: '#333333' },
      ],
    });
    const at = ['#222222', '#111111', '#abcdef', '#333333'].map((color) => svg.indexOf(color));
    expect(at).not.toContain(-1);
    expect(at.toSorted((a, b) => a - b)).toEqual(at);
  });
  test('a wider shadow has a line around it, and a smaller one is a smaller form', () => {
    const wide = drawn({ effects: [{ ...shadow, x: 0, y: 0, blur: 0, spread: 5 }] });
    expect(wide).toContain('stroke-width="10"');
    const small = drawn({ effects: [{ ...shadow, x: 0, y: 0, blur: 0, spread: -5 }] });
    expect(small).toContain('M5 5L195 5L195 95L5 95Z');
  });
  test('one inside is cut to the form', () => {
    const svg = drawn({ effects: [{ ...inner, x: 0, y: 0, blur: 0, spread: 5 }] });
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).toContain('clip-path="url(#');
    expect(svg).not.toContain('feGaussianBlur');
  });
  test('a blur takes the text along', () => {
    const svg = drawSvg(
      holding(shaped({ effects: [{ ...blur, blur: 6 }] }, 'rectangle', { text: [{ text: 'Hi' }] })),
    );
    expect(svg).toMatch(/<g filter="url\(#[^"]+\)">.*Hi/su);
    expect(svg).toContain('stdDeviation="3"');
  });
  test('a table only has the blur', () => {
    const svg = drawn({ effects: [{ ...shadow, color: '#123456' }, blur] }, 'table');
    expect(svg).not.toContain('#123456');
    expect(svg).toContain('feGaussianBlur');
  });
  test('any effects give a picture without a number that is none, with room for them', () => {
    void assert(
      property(anyEffect, constantFrom('rectangle', 'ellipse', 'actor', 'cloud'), (one, kind) => {
        const effects = soundEffects([one]);
        expect(drawn({ effects }, kind)).not.toMatch(/NaN|Infinity|undefined/u);
        const [first = page] = holding(shaped({ effects }, kind)).pages;
        const bounds = boundsWithTexts(sceneOf(first, { measure: guessed, live: false }), guessed);
        const reach = castReach({ shadow: false, effects });
        expect(bounds?.width ?? 0).toBeGreaterThanOrEqual(200 + 2 * reach - 0.01);
      }),
      { numRuns: 80 },
    );
  });
  test('grain is the same each time, and has no more spots than can be drawn', () => {
    const grain = (gap: number): string =>
      drawn({ paints: [{ as: 'grain', gap, size: 1, stops: [{ at: 0, color: '#000000' }] }] });
    expect(grain(4)).toBe(grain(4));
    expect(grain(1).length).toBeLessThan(400_000);
  });
});

describe('mixing', () => {
  test('is told of the whole of the shape', () => {
    expect(drawn({ mix: 'multiply' })).toContain('style="mix-blend-mode:multiply"');
    expect(drawn({})).not.toContain('mix-blend-mode');
  });
  test('goes past the frame that the shape is cut to, and not as far as the paper', () => {
    const frame = shaped({}, 'rectangle', { id: thingId('f'), clips: true });
    const inside = shaped({ mix: 'screen' }, 'rectangle', { parent: thingId('f') });
    const diagram = holding(frame, inside);
    expect(drawSvg(diagram)).toMatch(/<g style="mix-blend-mode:screen"><g clip-path=/u);
    expect(drawSvg(diagram)).not.toContain('isolation');
    expect(drawSvg(diagram, { background: '#ffffff' })).toContain('style="isolation:isolate"');
    // Inside of a page, what lies behind the picture is no part of it
    expect(drawHtml(diagram)).toContain('style="isolation:isolate"');
  });
});

test('only what can be drawn is kept', () => {
  expect(soundEffects([])).toBeUndefined();
  expect(soundEffects(Array.from({ length: 20 }, () => shadow))).toHaveLength(MOST_EFFECTS);
  expect(soundEffects([{ ...shadow, opacity: 3, blur: -2, spread: 900 }])).toEqual([
    { ...shadow, opacity: 1, blur: 0, spread: 200 },
  ]);
  void assert(
    property(anyEffect, (one) => {
      const sound = soundEffects([one]);
      expect(soundEffects(sound)).toEqual(sound);
    }),
  );
});

describe('files', () => {
  const formats = ['json', 'drawio'] as const;
  const again = (look: Partial<Look>): Promise<(Look | undefined)[]> =>
    Promise.all(
      formats.map(async (format) => {
        const { pages } = await readDiagram(writeDiagram(holding(shaped(look)), format));
        return pages[0]?.things.find((thing) => thing.kind === 'shape')?.look;
      }),
    );
  test('keep the effects and each way to mix, and say nothing of the usual ones', async () => {
    const effects: Effect[] = [
      { ...shadow, color: sure(Color, 'rgb(1 2 3)'), x: -4.5, spread: 3 },
      { ...inner, opacity: 0.5 },
      { ...blur, blur: 7 },
    ];
    const looks = await again({ effects });
    looks.forEach((look) => {
      expect(look?.effects).toEqual(effects);
    });
    const mixed = await Promise.all(MIXES.slice(1).map((mix) => again({ mix })));
    expect(mixed.map((both) => both.map((look) => look?.mix))).toEqual(
      MIXES.slice(1).map((mix) => [mix, mix]),
    );
    formats.forEach((format) => {
      expect(writeDiagram(holding(shaped({})), format)).not.toMatch(/effects|"?mix/iu);
    });
  });
  test('with words that are none, leave those out', async () => {
    const style = 'meguriEffects=glow 3|shadow|shadow #ff0000 a|blur 4;meguriMix=stir;';
    const text = fileOf(cells(vertex('a', '', style, 'x="0" y="0" width="9" height="9"')));
    const { pages } = await readDiagram(text);
    const look = pages[0]?.things.find((thing) => thing.kind === 'shape')?.look;
    expect(look?.effects).toEqual([{ ...blur, blur: 4 }]);
    expect(look?.mix).toBeUndefined();
  });
});

test('the CSS has all shadows in one line, and the blur and the mixing', () => {
  const css = cssOf({
    shadow: true,
    mix: 'overlay',
    effects: [
      { ...shadow, color: '#ff0000', opacity: 0.5, x: 1, y: 2, blur: 3, spread: 4 },
      { ...inner, color: '#000000', opacity: 1, x: 0, y: 0, blur: 5, spread: 0 },
      { ...blur, blur: 8 },
    ],
  });
  expect(css).toContain(
    'box-shadow: 1px 2px 3px 4px rgb(255 0 0 / 50%), inset 0 0 5px rgb(0 0 0 / 100%), 2px 3px 0 rgb(0 0 0 / 25%);',
  );
  expect(css).toContain('filter: blur(4px);');
  expect(css).toContain('mix-blend-mode: overlay;');
});

test('one that is hidden is kept in both kinds of files, and shows nowhere', async () => {
  const off = true as const;
  const effects = [{ ...shadow, off, opacity: 0.5 }, inner, { ...blur, off }];
  await Promise.all(
    (['json', 'drawio'] as const).map(async (format) => {
      const read = await readDiagram(writeDiagram(holding(shaped({ effects })), format));
      const shape = read.pages[0]?.things.find((thing) => thing.kind === 'shape');
      expect(shape?.look.effects).toEqual(effects);
    }),
  );
  const only = { effects: [inner] };
  expect(drawn({ effects })).toBe(drawn(only));
  expect(cssOf({ effects })).toBe(cssOf(only));
  const hidden = { ...LOOK, effects: [{ ...shadow, off, spread: 90 }] };
  expect(castReach(hidden)).toBe(castReach(LOOK));
});

describe('what is seen through a shape', () => {
  const below = { ...shaped({ fill: '#123456' }), id: thingId('below') };
  const over = shaped({ fill: undefined, effects: [{ ...EFFECTS.backdrop, blur: 10 }] });
  const count = (text: string, part: string): number => text.split(part).length - 1;
  test('is what lies below it, once more and blurred, over the paper', () => {
    const svg = drawSvg(holding(below, over));
    expect(count(svg, 'fill="#123456"')).toBe(2);
    expect(svg).toContain('stdDeviation="5"');
    expect(count(drawSvg(holding(over, below)), 'fill="#123456"')).toBe(1);
  });
  test('follows a thing below that is moved', () => {
    const options = { measure: guessed, live: true };
    const pageWith = (x: number) => ({
      ...page,
      things: [...page.things, { ...below, box: { ...below.box, x } }, over],
    });
    const first = sceneOf(pageWith(0), options);
    const next = sceneOf(pageWith(7), options, first);
    expect(next.markOf(thingId('a'))).not.toBe(first.markOf(thingId('a')));
    expect(changedSince(first, next)).toBeUndefined();
    const same = sceneOf(pageWith(7), options);
    expect(JSON.stringify(next.markOf(thingId('a')))).toBe(
      JSON.stringify(same.markOf(thingId('a'))),
    );
  });
  test('grows softer along the way, and is bent by glass', () => {
    const growing = { ...EFFECTS.backdrop, blur: 0, until: 12, angle: 90 };
    const soft = drawSvg(holding(below, { ...over, look: { ...over.look, effects: [growing] } }));
    expect(count(soft, '<feGaussianBlur')).toBe(8);
    const glass = drawSvg(
      holding(below, { ...over, look: { ...over.look, effects: [EFFECTS.glass] } }),
    );
    expect(count(glass, 'scale(')).toBeGreaterThan(8);
  });
});
test('a texture moves the edge, the same way each time', () => {
  const rough = drawn({ effects: [{ ...EFFECTS.texture, blur: 4, spread: 3 }] });
  expect(rough).toBe(drawn({ effects: [{ ...EFFECTS.texture, blur: 4, spread: 3 }] }));
  expect(rough.length).toBeGreaterThan(drawn({}).length + 500);
});
test('grain has all of its colors', () => {
  const svg = drawn({
    paints: [
      {
        as: 'grain',
        stops: [
          { at: 0, color: '#ff0000' },
          { at: 1, color: '#00ff00' },
        ],
      },
    ],
  });
  expect(svg).toContain('fill="#ff0000"');
  expect(svg).toContain('fill="#00ff00"');
});
