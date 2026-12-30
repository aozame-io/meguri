/** What a line is drawn as: the signs at its ends, two strokes, pipes, wires and broad arrows. */
import { describe, expect, test } from 'bun:test';

import { distance, type Point } from '../src/canvas/geometry';
import { tidy, type Mark } from '../src/canvas/marks';
import { sideOf } from '../src/draw/bodyMarks';
import { lineMark } from '../src/draw/lineMark';
import { guessed } from '../src/draw/text';
import { newLine } from '../src/file/fresh';
import { arrowAt } from '../src/lines/arrows';
import { ARROW_KEYS, arrowOf } from '../src/looks';
import { NO_ARROW, type Line } from '../src/model';
import { pathText } from '../src/shapes/path';
import { thingId } from './ids';

/** A ball as wide as the sign is long, with its right side there. */
const ball = (x: number): string => {
  const [middle, left] = [x - 5, x - 10];
  const [right, near] = [tidy(middle + 2.76), tidy(middle - 2.76)];
  return `M${middle} -5C${right} -5 ${x} -2.76 ${x} 0C${x} 2.76 ${right} 5 ${middle} 5C${near} 5 ${left} 2.76 ${left} 0C${left} -2.76 ${near} -5 ${middle} -5Z`;
};
const TOES = 'M0 -5L-10 0L0 5L-10 0L0 -5';
/** Each sign on a line from the left to 0, with a length of 10: its form, whether it has an inside, and where the line stops. */
const SIGNS: Readonly<Record<string, readonly [string, boolean | 'always' | 'never', number]>> = {
  classic: ['M0 0L-10 -5L-7.5 0L-10 5Z', true, -7.5],
  classicThin: ['M0 0L-10 -3.3L-7.5 0L-10 3.3Z', true, -7.5],
  open: ['M-10 -5L0 0L-10 5', false, 0],
  openThin: ['M-10 -3.3L0 0L-10 3.3', false, 0],
  block: ['M0 0L-10 -5L-10 0L-10 5Z', true, -10],
  blockThin: ['M0 0L-10 -3.3L-10 0L-10 3.3Z', true, -10],
  doubleBlock: ['M-10 0L-20 -5L-20 0L-20 5ZM0 0L-10 -5L-10 0L-10 5Z', true, -20],
  async: ['M0 0L-10 -5L-10 0Z', true, -10],
  openAsync: ['M-10 -5L0 0', false, 0],
  oval: [
    'M0 -5C2.76 -5 5 -2.76 5 0C5 2.76 2.76 5 0 5C-2.76 5 -5 2.76 -5 0C-5 -2.76 -2.76 -5 0 -5Z',
    true,
    -5,
  ],
  diamond: ['M0 0L-5 -5L-10 0L-5 5Z', true, -10],
  diamondThin: ['M0 0L-5 -2.9L-10 0L-5 2.9Z', true, -10],
  box: ['M0 -5L-10 -5L-10 5L0 5Z', true, -10],
  circlePlus: [
    'M-10 -10C-4.48 -10 0 -5.52 0 0C0 5.52 -4.48 10 -10 10C-15.52 10 -20 5.52 -20 0C-20 -5.52 -15.52 -10 -10 -10ZM-20 0L0 0M-10 -10L-10 10',
    true,
    -20,
  ],
  // The line ends at its back
  halfCircle: ['M0 -10C-13.3 -10 -13.3 10 0 10', false, -10],
  cross: ['M-15 -5L-5 5M-15 5L-5 -5', false, 0],
  dash: ['M-15 -5L-5 5', false, 0],
  ERone: ['M-5 -5L-5 5', false, 0],
  ERmandOne: ['M-5 -5L-5 5M-10 -5L-10 5', false, 0],
  ERmany: [TOES, false, 0],
  ERoneToMany: [`${TOES}M-10 -5L-10 5`, false, 0],
  // The ball lies on the line, so it has an inside
  ERzeroToOne: [`M-5 -5L-5 5${ball(-10)}`, 'never', 0],
  ERzeroToMany: [`M0 -5L-10 0L0 5L-10 0L0 -5${ball(-10)}`, 'never', 0],
  sysMLPackCont: [`${ball(0)}M-10 0L0 0M-5 -5L-5 5`, 'never', -10],
  sysMLFound: [ball(0), 'always', -10],
  sysMLLost: [`${ball(0)}M-15.5 -5L-10 0L-15.5 5L-10 0`, 'always', 0],
};
const offered = ARROW_KEYS.filter((name) => name !== 'none' && !name.endsWith('Hollow'));

test('each sign that is offered has its form', () => {
  expect(Object.keys(SIGNS).toSorted()).toEqual([...new Set(offered)].toSorted());
  const [tip, from] = [
    { x: 0, y: 0 },
    { x: -50, y: 0 },
  ];
  offered.forEach((name) => {
    const drawn = arrowAt(arrowOf(name, { ...NO_ARROW, head: 'open', size: 9 }), tip, from, 1);
    const [form = '', fills, back = 0] = SIGNS[name] ?? [];
    expect([name, drawn && pathText(drawn.path), drawn?.fills]).toEqual([name, form, fills]);
    expect([name, drawn?.line.x.toFixed(2)]).toEqual([name, back.toFixed(2)]);
  });
});
test('a sign turns with its line', () => {
  const down = arrowAt(
    { head: 'classic', size: 9, filled: true },
    { x: 30, y: 80 },
    { x: 30, y: 0 },
    1,
  );
  expect(down && pathText(down.path)).toBe('M30 80L35 70L30 72.5L25 70Z');
});

const end = (x: number, y: number): Line['from'] => ({
  thing: undefined,
  at: undefined,
  point: { x, y },
});
const base = newLine(thingId('1'), end(0, 0), end(100, 0), 'straight');
type Change = Partial<Omit<Line, 'look'>> & { look?: Partial<Line['look']> };
const lineOf = ({ look, ...change }: Change): Line => ({
  ...base,
  start: NO_ARROW,
  end: NO_ARROW,
  ...change,
  look: { ...base.look, stroke: '#112233', strokeWidth: 1, rounded: false, ...look },
});
const WAY = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
];
const drawn = (change: Change, points = WAY, live = false): Mark[] =>
  lineMark(
    { line: lineOf(change), points, said: undefined },
    { measure: guessed, live },
  ).children.filter((child) => typeof child !== 'string');
const forms = (marks: readonly Mark[]): unknown[] => marks.map(({ attrs }) => attrs['d']);
const SIGN = { head: 'block', size: 9, filled: true };

describe('a line', () => {
  test('stops at the back of its signs, which are white where they are not filled', () => {
    const marks = drawn({ start: { ...SIGN, filled: false }, end: SIGN });
    expect(forms(marks)).toEqual([
      'M10 0L90 0',
      'M0 0L10 5L10 0L10 -5Z',
      'M100 0L90 -5L90 0L90 5Z',
    ]);
    expect(marks.map(({ attrs }) => attrs['fill'])).toEqual(['none', '#ffffff', '#112233']);
    expect(drawn({ end: { ...SIGN, head: 'open' } })[1]?.attrs['fill']).toBe('none');
  });
  test('is hit a little beside it too', () => {
    const wide = (change: Change): unknown => drawn(change, WAY, true)[0]?.attrs['stroke-width'];
    expect(wide({})).toBe(12);
    expect(wide({ look: { strokeWidth: 10 } })).toBe(18);
    // As far as its strokes and its heads reach
    expect(wide({ body: { as: 'double', width: 40 } })).toBe(40);
    expect(wide({ body: { as: 'arrow', width: 20, start: 5, end: 30 } })).toBe(50);
  });
  test('says how far it is seen through only where it is', () => {
    const seen = (opacity: number): unknown =>
      lineMark(
        { line: lineOf({ look: { opacity } }), points: WAY, said: undefined },
        { measure: guessed, live: false },
      ).attrs['opacity'];
    expect([seen(1), seen(0.5)]).toEqual([undefined, 0.5]);
  });
});

describe('a line with a body', () => {
  const corner = [...WAY, { x: 100, y: 50 }];
  test('is two strokes, as far from each other in a corner', () => {
    const [double, ...others] = drawn({ body: { as: 'double', width: 10 }, end: SIGN }, corner);
    expect(double?.attrs['d']).toBe('M0 -5L105 -5L105 50M0 5L95 5L95 50');
    expect(double?.attrs['fill']).toBe('none');
    // Their ends are open
    expect(others).toEqual([]);
  });
  test('is a pipe, closed and filled', () => {
    const [pipe] = drawn({ body: { as: 'pipe', width: 10 }, look: { fill: '#ffee00' } }, corner);
    expect(pipe?.attrs['d']).toBe('M0 -5L105 -5L105 50L95 50L95 5L0 5Z');
    expect(pipe?.attrs['fill']).toBe('#ffee00');
  });
  test('is an arrow, whose heads are three times as long as they say', () => {
    const body = { as: 'arrow', width: 10, start: 20, end: 30 } as const;
    expect(forms(drawn({ body, end: SIGN }))).toEqual(['M0 -5L73 -5L73 -20L100 0L73 20L73 5L0 5Z']);
    expect(forms(drawn({ body, start: SIGN, end: SIGN }))).toEqual([
      'M27 -5L73 -5L73 -20L100 0L73 20L73 5L27 5L27 15L0 0L27 -15Z',
    ]);
    // A short one keeps a piece of its shaft
    const short = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ];
    expect(forms(drawn({ body, end: SIGN }, short))).toEqual([
      'M0 -5L2 -5L2 -20L20 0L2 20L2 5L0 5Z',
    ]);
  });
  test('is a wire: a stroke with dashes of the other color, and its signs', () => {
    const look = { fill: '#ffee00', strokeWidth: 4 } as const;
    const over = (as: 'wire' | 'lined'): unknown[] => {
      const marks = drawn({ body: { as }, look, end: { ...SIGN, size: 6 } });
      expect(forms(marks).slice(0, 2)).toEqual(['M0 0L90 0', 'M0 0L90 0']);
      expect(marks).toHaveLength(3);
      return marks
        .slice(0, 2)
        .map(({ attrs }) => [attrs['stroke'], attrs['stroke-width'], attrs['stroke-dasharray']]);
    };
    expect(over('wire')).toEqual([
      ['#112233', 4, undefined],
      ['#ffee00', 4, '12'],
    ]);
    expect(over('lined')).toEqual([
      ['#112233', 4, undefined],
      ['#ffee00', 2, undefined],
    ]);
    expect(drawn({ body: { as: 'wire' }, look: { ...look, fill: undefined } })).toHaveLength(1);
  });
});
test('both sides of a line stay as far from each other in a round corner', () => {
  const look = { rounded: true };
  const corner = [...WAY, { x: 100, y: 50 }];
  // Around the same middle, with a radius of 15 outside and of 5 inside
  const [double] = drawn({ body: { as: 'double', width: 10 }, look }, corner);
  expect(double?.attrs['d']).toBe(
    'M0 -5L90 -5C98.28 -5 105 1.72 105 10L105 50M0 5L90 5C92.76 5 95 7.24 95 10L95 50',
  );
  const middle = { x: 100, y: 0 };
  [30, 90, 135, -60, -120].forEach((turn) => {
    const angle = (turn * Math.PI) / 180;
    const way = [
      { x: 0, y: 0 },
      middle,
      { x: 100 + 90 * Math.cos(angle), y: 90 * Math.sin(angle) },
    ];
    const [mark] = drawn({ body: { as: 'pipe', width: 4 }, look }, way);
    const numbers = [...String(mark?.attrs['d']).matchAll(/-?[\d.]+/gu)].map(([one]) =>
      Number(one),
    );
    const points = numbers.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: numbers[i + 1] ?? 0 }] : []));
    // There and back: a start, where the corner begins, its curve, and the end
    const [out, back] = [points.slice(0, 6), points.slice(6).toReversed()];
    const apart = [1, 4].map((i) => distance(out[i] ?? middle, back[i] ?? middle));
    const top = (side: readonly Point[]): Point => {
      const [a, one, two, b] = side.slice(1, 5);
      const at = (key: 'x' | 'y'): number =>
        ((a?.[key] ?? 0) + 3 * (one?.[key] ?? 0) + 3 * (two?.[key] ?? 0) + (b?.[key] ?? 0)) / 8;
      return { x: at('x'), y: at('y') };
    };
    [...apart, distance(top(out), top(back))].forEach((wide) => {
      expect(Math.abs(wide - 4)).toBeLessThan(turn > 100 || turn < -100 ? 0.6 : 0.2);
    });
  });
});
test('a way beside a sharp corner does not reach far out', () => {
  const back = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 0, y: 5 },
  ];
  const reach = (by: number): number => {
    const at = sideOf(back, by)[1];
    return Math.hypot((at?.x ?? 0) - 100, at?.y ?? 0);
  };
  // To the outside and the inside: at most three times the distance, times how near to each other its two sides are
  expect(reach(10)).toBeLessThan(60);
  expect(reach(-10)).toBeCloseTo(reach(10), 6);
  // One that goes straight back has no side of its own there
  const flat = sideOf([...WAY, { x: 0, y: 0 }], 10)[1];
  expect(flat).toEqual({ x: 100, y: -10 });
});
