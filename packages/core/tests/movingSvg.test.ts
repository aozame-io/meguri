/** SVG files whose shapes move by themselves: what is moved by a rule, and what is drawn for each moment. */
import { describe, expect, test } from 'bun:test';

import { drawSvg, type SvgOptions } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { readDrawio } from '../src/file/read';
import type { Diagram, Thing } from '../src/model';
import { motionLike, type Motion } from '../src/motion';
import { cells, fileOf, vertex } from './samples';

const at = (x: number, y: number, width = 80, height = 40): string =>
  `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
const edge = (id: string, from: string, to: string): string =>
  `<mxCell id="${id}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
/** Each with its motion, and another change. */
const withMotions = (
  things: readonly Thing[],
  motions: Readonly<Record<string, Motion>>,
  change: (thing: Thing) => Thing,
): Thing[] =>
  things.map((thing) => {
    const motion = motions[thing.id];
    return change(motion === undefined || thing.kind !== 'shape' ? thing : { ...thing, motion });
  });
async function drawn(
  inside: string,
  motions: Readonly<Record<string, Motion>>,
  options: SvgOptions = {},
  change: (thing: Thing) => Thing = (thing) => thing,
): Promise<string> {
  const diagram = await readDrawio(fileOf(cells(inside)));
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  const things = withMotions(page.things, motions, change);
  const moving: Diagram = { ...diagram, pages: [{ ...page, things }] };
  return drawSvg(moving, { moves: true, measure: guessed, ...options });
}
const count = (text: string, part: string): number => text.split(part).length - 1;
const sway = motionLike('sway', 1000);
const TWO = vertex('a', 'One', '', at(0, 0)) + vertex('b', 'Two', '', at(200, 100));

describe('a file that moves', () => {
  test('has one picture of a shape, and a rule that moves it around its middle', async () => {
    const text = await drawn(TWO, { a: motionLike('turn', 1000) });
    expect(count(text, '>One<')).toBe(1);
    expect(text).toContain('transform-origin:40px 20px');
    expect(text).toContain('rotate: 360deg');
    expect(text).toContain('infinite');
    expect(text).toContain('prefers-reduced-motion:no-preference');
    expect(text).not.toContain('meguri-f0');
  });

  test('is as it always was when nobody asks, when nothing moves, and at one time', async () => {
    const still = await drawn(TWO, {});
    expect(still).not.toContain('meguri-m');
    expect(await drawn(TWO, { a: sway }, { moves: undefined })).not.toContain('<style>');
    expect(await drawn(TWO, { a: sway }, { time: 500 })).not.toContain('<style>');
  });

  test('has room for how far the shapes go', async () => {
    const widthOf = (text: string): number => Number(/ width="(?<wide>[\d.]+)"/u.exec(text)?.[1]);
    const [still, moving] = [await drawn(TWO, {}), await drawn(TWO, { b: sway })];
    expect(widthOf(moving) - widthOf(still)).toBeCloseTo(40);
  });

  test('takes what lies in a shape along, with both motions around each other', async () => {
    const inside =
      vertex('a', 'One', 'container=1;', at(0, 0, 200, 100)) +
      vertex('b', 'Two', '', at(20, 20)).replace('parent="1"', 'parent="a"');
    const text = await drawn(inside, { a: sway, b: sway });
    expect(text).toMatch(/<g class="meguri-m0"><g class="meguri-m1">/u);
    expect(count(text, '>Two<')).toBe(1);
  });

  test('draws a line to a shape that moves away for each moment, and one between still ones once', async () => {
    const lines = TWO + vertex('c', 'Three', '', at(0, 200)) + edge('l', 'a', 'b');
    const text = await drawn(lines + edge('m', 'b', 'c'), { a: sway });
    // There and back in 2 seconds, 25 times in each
    expect(count(text, 'class="meguri-f"')).toBe(50);
    expect(count(text, 'class="meguri-s"')).toBe(1);
  });

  test('stays at the end after a motion that goes once', async () => {
    const lines = TWO + edge('l', 'a', 'b');
    const text = await drawn(lines, { a: { ...sway, again: undefined } });
    expect(count(text, ' forwards"')).toBe(1);
    expect(text).not.toContain('infinite');
  });

  test('draws what is cut off by a frame that stays anew, and gives each window its own name', async () => {
    const inside =
      vertex('a', 'One', 'container=1;', at(0, 0, 100, 100)) +
      vertex('b', 'Two', '', at(60, 20)).replace('parent="1"', 'parent="a"');
    const clip = (thing: Thing): Thing =>
      thing.id === 'a' && thing.kind === 'shape' ? { ...thing, clips: true } : thing;
    const text = await drawn(inside, { b: sway }, {}, clip);
    expect(count(text, 'class="meguri-f"')).toBe(50);
    const names = [...text.matchAll(/ id="(?<name>[^"]+)"/gu)].map((found) => found[1]);
    expect(new Set(names).size).toBe(names.length);
    // One that moves with all that is in it needs none of that
    expect(await drawn(inside, { a: sway }, {}, clip)).not.toContain('class="meguri-f"');
  });
});
