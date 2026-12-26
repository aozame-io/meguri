/** GIF files, read again by a reader of their own; what moves in them; and the pages in HTML. */
import { describe, expect, test } from 'bun:test';

import { gifWriter } from '../src/draw/gif';
import { colorsOf, keyOf } from '../src/draw/gifColors';
import { loopOf, stillAt } from '../src/draw/moving';
import { drawSvg } from '../src/draw/svg';
import { readDrawio } from '../src/file/read';
import { readGif } from './gifReader';
import { BOX, cells, fileOf, vertex } from './samples';

/** A dot as a canvas gives it, from a color as it is written. */
const dot = (color: number): number =>
  (((color & 0xff) << 16) | (color & 0xff_00) | (color >>> 16) | 0xff_00_00_00) >>> 0;
const pictureOf = (colors: readonly number[]): Uint32Array => new Uint32Array(colors.map(dot));
const write = (width: number, pictures: readonly (readonly number[])[], delay = 5): Blob => {
  const [first = []] = pictures;
  const all = pictures.map(pictureOf);
  const writer = gifWriter({ width, height: first.length / width, delay, samples: all });
  all.forEach((one) => {
    writer.add(one);
  });
  return writer.finish();
};
const dice = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
};

describe('a GIF file', () => {
  test('has the size, the time, and begins anew after the last', async () => {
    const file = write(2, [[0xff_00_00, 0x00_ff_00, 0x00_00_ff, 0xff_ff_ff]], 7);
    expect(file.type).toBe('image/gif');
    expect(await readGif(file)).toEqual({
      width: 2,
      height: 2,
      isEndless: true,
      pictures: [{ colors: [0xff_00_00, 0x00_ff_00, 0x00_00_ff, 0xff_ff_ff], delay: 7 }],
    });
  });
  test('what does not change is still there in the next picture, and may come back', async () => {
    const pictures = [
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => i * 0x10_10_10),
      [1, 2, 3, 4, 200, 6, 7, 8, 9].map((i) => (i === 200 ? 0xff_00_00 : i * 0x10_10_10)),
      [1, 2, 3, 4, 200, 6, 7, 8, 9].map((i) => (i === 200 ? 0xff_00_00 : i * 0x10_10_10)),
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => i * 0x10_10_10),
    ];
    const read = await readGif(write(3, pictures));
    expect(read.pictures.map(({ colors }) => colors)).toEqual(pictures);
  });
  test.each([1, 2, 3, 4, 5, 6])('any picture comes back as it was, %d', async (seed) => {
    const roll = dice(seed);
    // Few colors in long runs, or many in none: the codes come in all lengths, and begin anew more than once
    const count = [2, 7, 40, 120, 200, 255][seed - 1] ?? 2;
    const palette = Array.from({ length: count }, (_, i) => {
      const [red, green, blue] = [i % 8, Math.floor(i / 8) % 8, Math.floor(i / 64)];
      return (red * 32 + 4) * 65_536 + (green * 32 + 4) * 256 + blue * 32 + 4;
    });
    const [width, height] = [97, 60 + seed * 40];
    const picture = (): number[] => {
      let color = palette[0] ?? 0;
      return Array.from({ length: width * height }, () => {
        if (roll() < 1 / seed) color = palette[Math.floor(roll() * count)] ?? 0;
        return color;
      });
    };
    const pictures = [picture(), picture()];
    const read = await readGif(write(width, pictures));
    expect(read.pictures.map(({ colors }) => colors)).toEqual(pictures);
  });
  test('more colors than it can have become the nearest ones', () => {
    const roll = dice(9);
    const colors = Array.from({ length: 20_000 }, () => Math.floor(roll() * 0x1_00_00_00));
    const { table, numberOf } = colorsOf([pictureOf(colors)]);
    const away = colors.map((color) => {
      const number = numberOf[keyOf(dot(color))] ?? 0;
      expect(number).toBeLessThan(255);
      return Math.hypot(
        (color >>> 16) - (table[number * 3] ?? 0),
        ((color >>> 8) & 0xff) - (table[number * 3 + 1] ?? 0),
        (color & 0xff) - (table[number * 3 + 2] ?? 0),
      );
    });
    // Of 441 between black and white
    expect(away.reduce((sum, one) => sum + one, 0) / away.length).toBeLessThan(25);
  });
  test('nothing but one color', async () => {
    const white = Array.from({ length: 5000 }, () => 0xff_ff_ff);
    const read = await readGif(write(50, [white, white]));
    expect(new Set(read.pictures.flatMap(({ colors }) => colors))).toEqual(new Set([0xff_ff_ff]));
  });
});

describe('lines that flow', () => {
  const flowing = async (style: string): Promise<string> =>
    drawSvg(
      await readDrawio(
        fileOf(
          cells(
            `${vertex('a', '', '', BOX)}${vertex('b', '', '', 'x="300" y="0" width="100" height="60"')}<mxCell id="l" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`,
          ),
        ),
      ),
    );
  const offsets = (svg: string, part: number): number[] =>
    Array.from(stillAt(svg, part).matchAll(/stroke-dashoffset: (-?[\d.]+)px/gu), ([, by]) =>
      Number(by),
    );
  test('are at one place at each time, and at the end where they began', async () => {
    const svg = await flowing('flowAnimation=1;');
    expect(loopOf(svg)).toBe(500);
    expect(stillAt(svg, 0.25)).not.toContain('data-flow=""');
    expect(offsets(svg, 0)).toEqual([16]);
    expect(offsets(svg, 0.25)).toEqual([12]);
    expect(offsets(svg, 0.75)).toEqual([4]);
    // A whole dash and gap further it looks the same
    expect(offsets(svg, 1)).toEqual([16]);
  });
  test('the other way they go the other way', async () => {
    const svg = await flowing('flowAnimation=1;flowAnimationDirection=reverse;');
    expect([offsets(svg, 0), offsets(svg, 0.25)]).toEqual([[0], [4]]);
  });
  test('very slow ones go quicker, and where nothing flows nothing changes', async () => {
    expect(loopOf(await flowing('flowAnimation=1;flowAnimationDuration=60000;'))).toBe(4000);
    const still = await flowing('');
    expect(loopOf(still)).toBe(0);
    expect(stillAt(still, 0.5)).toBe(still);
  });
});
