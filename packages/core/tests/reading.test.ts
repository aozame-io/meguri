/** Reading a drawing: how far boxes are apart, and the CSS of things. */
import { describe, expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import { gapsBetween } from '../src/canvas/gaps';
import type { Box } from '../src/canvas/geometry';
import { sceneOf } from '../src/draw/scene';
import { cssOfLine, cssOfShape } from '../src/editor/css';
import { newLine } from '../src/file/fresh';
import { endOn, richOf, type Shape, type Thing } from '../src/model';
import { NO_STYLES, type Styles } from '../src/style';
import { thingId } from './ids';
import { drawing, frame, made } from './stackSamples';

const box = (x: number, y: number, width = 100, height = 40): Box => ({ x, y, width, height });
const lengths = (one: Box, other: Box): Record<string, number> =>
  Object.fromEntries(gapsBetween(one, other).map(({ side, length }) => [side, length]));

describe('the way between two boxes', () => {
  test('side by side it is one, and across a corner there are two', () => {
    expect(lengths(box(0, 0), box(130, 0))).toEqual({ right: 30 });
    expect(lengths(box(130, 0), box(0, 0))).toEqual({ left: 30 });
    expect(lengths(box(0, 0), box(120, 90))).toEqual({ right: 20, bottom: 50 });
    expect(lengths(box(0, 100), box(10, 0))).toEqual({ top: 60 });
  });
  test('it is drawn where both are, and touching boxes have none', () => {
    const [gap] = gapsBetween(box(0, 0, 100, 100), box(130, 60, 100, 100));
    expect(gap).toMatchObject({ from: { x: 100, y: 80 }, to: { x: 130, y: 80 } });
    expect(gapsBetween(box(0, 0), box(100, 0))).toEqual([]);
  });
  test('one in the other shows how far in it lies', () => {
    const [inner, outer] = [box(20, 10, 50, 20), box(0, 0, 100, 40)];
    const all = { left: 20, right: 30, top: 10, bottom: 10 };
    expect(lengths(inner, outer)).toEqual(all);
    expect(lengths(outer, inner)).toEqual(all);
  });
});

const cssOf = (things: readonly Thing[], id: string, styles: Styles = NO_STYLES): string[] => {
  const [page] = drawing(things).pages;
  if (page === undefined) throw new Error('no page');
  const scene = sceneOf(page, { measure: () => 10, live: false });
  const placed = scene.placed.get(thingId(id));
  const line = scene.lines.get(thingId(id));
  const around = { family: scene.family, styles };
  if (line !== undefined) return cssOfLine(line.line, around).split('\n');
  if (placed === undefined) throw new Error(`no ${id}`);
  return cssOfShape(placed, around).split('\n');
};
const one = (change: Partial<Shape>): Shape =>
  made(thingId('one'), [120, 40], { parent: thingId('layer'), ...change });
const has = (css: readonly string[], rules: readonly string[]): void => {
  rules.forEach((rule) => {
    expect(css).toContain(rule);
  });
};
const { look, textLook } = made(thingId('any'), [1, 1]);

describe('CSS', () => {
  test('a button has its size, its colors, its corners and its text', () => {
    const css = cssOf(
      [
        one({
          text: richOf('Buy'),
          look: { ...look, fill: '#3355ff', rounded: true, shadow: true, opacity: 0.5 },
          textLook: {
            ...textLook,
            size: 14,
            bold: true,
            color: '#ffffff',
            family: 'Noto Sans, serif',
          },
        }),
      ],
      'one',
    );
    [
      'width: 120px;',
      'height: 40px;',
      'background: #3355ff;',
      'border: 1px solid #000000;',
      'border-radius: 6px;',
      'box-shadow: 2px 3px 0 rgb(0 0 0 / 25%);',
      'opacity: 0.5;',
      'color: #ffffff;',
      'font-family: "Noto Sans", serif;',
      'font-size: 14px;',
      'font-weight: 700;',
    ].forEach((rule) => {
      expect(css).toContain(rule);
    });
    expect(css.join('\n')).not.toContain('position');
  });
  test('a style is named, and its name cannot end the comment', () => {
    const styles: Styles = {
      colors: [{ id: sure(StyleId, 'm'), name: 'Main */ x', color: '#ff0000' }],
      texts: [],
    };
    const css = cssOf(
      [one({ look: { ...look, fill: '#ff0000' }, styled: { fill: sure(StyleId, 'm') } })],
      'one',
      styles,
    );
    expect(css).toContain('background: #ff0000; /* Main * / x */');
  });
  test('auto layout is flex, and what fills it says so', () => {
    const outer = frame({ parent: thingId('layer') });
    const things = [
      outer,
      made(thingId('fills'), [80, 40], { parent: outer.id, sizing: { width: 'fill' } }),
      made(thingId('stays'), [80, 40], { parent: outer.id }),
    ];
    const css = cssOf(things, outer.id);
    expect(css).toContain('display: flex;');
    expect(css).toContain(`flex-direction: ${outer.stack?.way ?? ''};`);
    expect(cssOf(things, 'fills').join(',')).toContain(
      outer.stack?.way === 'row' ? 'flex: 1;' : 'align-self: stretch;',
    );
    expect(cssOf(things, 'stays').join(',')).not.toContain('position');
  });
  test('in another container it goes by the sides that it is held to', () => {
    const home = made(thingId('home'), [200, 100], {
      parent: thingId('layer'),
      container: true,
    });
    const inside = (change: Partial<Shape>): string[] =>
      cssOf(
        [
          home,
          made(thingId('in'), [80, 40], {
            parent: thingId('home'),
            box: box(20, 10, 80, 40),
            ...change,
          }),
        ],
        'in',
      );
    has(inside({}), ['left: 20px;', 'top: 10px;']);
    has(inside({ anchors: { x: 'end', y: 'both' } }), [
      'right: 100px;',
      'top: 10px;',
      'bottom: 50px;',
    ]);
    expect(inside({ anchors: { y: 'both' } }).join(',')).not.toContain('height');
    has(inside({ anchors: { x: 'center', y: 'scale' } }), [
      'left: calc(50% - 80px);',
      'top: 10%;',
      'height: 40%;',
    ]);
  });
  test('a form that is no box says so, and a line has the words of SVG', () => {
    expect(cssOf([one({ shape: 'rhombus' })], 'one')[0]).toContain('SVG');
    expect(cssOf([one({ shape: 'ellipse' })], 'one')).toContain('border-radius: 50%;');
    const ends = [endOn({ x: 0, y: 0 }), endOn({ x: 90, y: 0 })] as const;
    const line = {
      ...newLine(thingId('layer'), ...ends, 'straight'),
      id: thingId('line'),
    };
    expect(cssOf([line], 'line')).toContain('stroke-width: 1px;');
  });
});
