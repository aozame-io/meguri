/** What moves along a line, and the colors that turn into another one across a shape. */
import { describe, expect, test } from 'bun:test';

import type { Mark } from '../src/canvas/marks';
import { flowingDashes, flowMarks } from '../src/draw/flow';
import { gradientMark, shineMarks } from '../src/draw/gradient';
import { LOOK, type Look } from '../src/model';

/** The numbers for the rule that moves a mark. */
const moved = (attrs: Mark['attrs']): Record<string, string> =>
  Object.fromEntries(
    String(attrs['style'])
      .split('; ')
      .map((said) => said.split(': ') as [string, string]),
  );
const WAY = 'M0 0L100 0';

describe('dashes that move', () => {
  const by = (dashes: string | undefined, change = {}): Record<string, string> =>
    moved(flowingDashes({ as: 'dash', reverse: false, ...change }, dashes));
  test('come to where the next one was, or it would be seen to jump', () => {
    expect(by('6 4')['--flow']).toBe('10px');
    // Three lengths are a dash, a gap, a dash, and then a gap, a dash, a gap
    expect(by('6 4 2')['--flow']).toBe('24px');
  });
  test('are there also where the line has none', () => {
    expect(flowingDashes({ as: 'dash', reverse: false }, undefined)['stroke-dasharray']).toBe('8');
    expect(by(undefined)['--flow']).toBe('16px');
  });
  test('are as quick on every line: 16 pixels in the time that is said', () => {
    expect(by(undefined)['--time']).toBe('500ms');
    expect(by('16 16')['--time']).toBe('1000ms');
    expect(by('16 16', { time: 200 })['--time']).toBe('400ms');
    // Quicker than that they would flicker
    expect(by('1 1', { time: 100 })['--time']).toBe('100ms');
    expect(by('6 4')['--wait']).toBe('0ms');
  });
  test('go the other way round, or are not there for what else moves', () => {
    expect(by(undefined)['--way']).toBe('normal');
    expect(by(undefined, { reverse: true })['--way']).toBe('reverse');
    expect(flowingDashes({ as: 'dot', reverse: false }, '6 4')).toEqual({});
  });
});

describe('dots on a line', () => {
  const widths = (as: 'dot' | 'ring', wide: number, size?: number): unknown[] =>
    flowMarks({ as, size, reverse: false }, WAY, '#112233', wide).map(
      ({ attrs }) => attrs['stroke-width'],
    );
  test('are only there where they are asked for', () => {
    expect(flowMarks(undefined, WAY, '#112233', 1)).toEqual([]);
    expect(flowMarks({ as: 'dash', reverse: false }, WAY, '#112233', 1)).toEqual([]);
  });
  test('are larger than the line, and at least large enough to be seen', () => {
    expect([1, 4].map((wide) => widths('dot', wide))).toEqual([[8], [12]]);
    expect(widths('dot', 4, 20)).toEqual([20]);
    expect(widths('dot', 4, 2)).toEqual([8]);
    expect(widths('dot', 4, 5000)).toEqual([1000]);
  });
  test('or rings: a white dot on another one, with an edge as wide as the line', () => {
    expect([1, 4].map((wide) => widths('ring', wide))).toEqual([
      [12, 10],
      [16, 8],
    ]);
    expect(widths('ring', 4, 2)).toEqual([12, 4]);
    const inks = flowMarks({ as: 'ring', reverse: false }, WAY, '#112233', 1).map(
      ({ attrs }) => attrs['stroke'],
    );
    expect(inks).toEqual(['#112233', '#ffffff']);
  });
  test('are as far from each other on all of the way, which one takes the time that is said for', () => {
    const dots = (change: object): Mark['attrs'] =>
      flowMarks({ as: 'dot', reverse: false, ...change }, WAY, '#112233', 1)[0]?.attrs ?? {};
    const four = dots({ count: 4, time: 2000 });
    expect(four).toMatchObject({
      pathLength: 100,
      'stroke-dasharray': '0 25.25',
      // In a picture the first one stands half of that from the start
      'stroke-dashoffset': -12.625,
      'stroke-linecap': 'round',
    });
    expect(moved(four)).toEqual({
      '--flow': '25.25px',
      '--time': '500ms',
      '--wait': '-250ms',
      '--way': 'normal',
    });
    expect(moved(dots({}))).toMatchObject({ '--flow': '101px', '--time': '1500ms' });
  });
  test('are one at least, whole ones, and not more than can be told apart', () => {
    const gap = (count: number): unknown =>
      flowMarks({ as: 'dot', count, reverse: false }, WAY, '#112233', 1)[0]?.attrs[
        'stroke-dasharray'
      ];
    expect([0, 1, 2.9, 1000].map(gap)).toEqual(['0 101', '0 101', '0 50.5', '0 2.02']);
  });
});

test('a color turns into the other one to the side that is said', () => {
  const at = (gradientTo: Look['gradientTo']): Mark =>
    gradientMark({ ...LOOK, fill: '#ffee00', gradient: '#112233', gradientTo });
  const ways = (['north', 'south', 'east', 'west'] as const).map((to) => {
    const { x1, y1, x2, y2 } = at(to).attrs;
    return [to, [x1, y1], [x2, y2]];
  });
  expect(ways).toEqual([
    ['north', [0, 1], [0, 0]],
    ['south', [0, 0], [0, 1]],
    ['east', [0, 0], [1, 0]],
    ['west', [1, 0], [0, 0]],
  ]);
  expect(at('radial').tag).toBe('radialGradient');
  const stops = at('east').children.map((stop) => (typeof stop === 'string' ? {} : stop.attrs));
  expect(stops).toEqual([
    { offset: 0, 'stop-color': '#ffee00' },
    { offset: 1, 'stop-color': '#112233' },
  ]);
});
test('light falls on the upper half of a shape only, and gets less on its way down', () => {
  const [light, form] = shineMarks(WAY);
  const { x1, y1, x2, y2 } = light?.attrs ?? {};
  expect([x1, y1, x2, y2]).toEqual([0, 0, 0, 1]);
  const stops = (light?.children ?? []).flatMap((stop) =>
    typeof stop === 'string' ? [] : [[stop.attrs['offset'], stop.attrs['stop-opacity']]],
  );
  expect(stops).toEqual([
    [0, 0.7],
    [0.5, 0.1],
    [0.5, 0],
  ]);
  expect(form?.attrs['pointer-events']).toBe('none');
});
