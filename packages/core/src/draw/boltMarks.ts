/** Lines like lightning, and with a jolt in the middle. Both go straight from one end to the other, however they bend. */
import type { Body } from '../body';
import { distance, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Line } from '../model';
import { closed, open, pathText } from '../shapes/path';

/** How far such a line stays from what it joins. */
const GAP = 10;
type Spot = readonly [along: number, aside: number];
/** Two points of each side of the bolt, as parts of its length: the way back is the same turned by half. */
const BOLT: readonly Spot[] = [
  [0.52, -0.035],
  [0.4, 0.1],
];
const HEAD = { long: 10, half: 5 };

export function boltMarks(
  line: Line,
  body: Extract<Body, { as: 'bolt' | 'zigzag' }>,
  points: readonly Point[],
  ink: Mark['attrs'],
): Mark[] {
  const [from, to] = [points[0], points.at(-1)];
  if (from === undefined || to === undefined) return [];
  const whole = distance(from, to);
  if (whole === 0) return [];
  const gap = Math.min(GAP, whole / 4);
  const long = whole - 2 * gap;
  const [x, y] = [(to.x - from.x) / whole, (to.y - from.y) / whole];
  const at = ([along, aside]: Spot): readonly [number, number] => [
    from.x + x * (gap + along) - y * aside,
    from.y + y * (gap + along) + x * aside,
  ];
  if (body.as === 'bolt') {
    const there = BOLT.map(([along, aside]): Spot => [along * long, aside * long]);
    const back = there.map(([along, aside]): Spot => [long - along, -aside]);
    const d = pathText(closed(...[[0, 0] as const, ...there, [long, 0] as const, ...back].map(at)));
    return [mark('path', { d, fill: line.look.fill ?? 'none', ...ink })];
  }
  const jolt = Math.min(18, long / 5);
  const way = open(
    ...[
      [0, 0] as const,
      [long / 2 + jolt, -jolt / 3] as const,
      [long / 2 - jolt, jolt / 3] as const,
      [long - HEAD.long, 0] as const,
    ].map(at),
  );
  const head = closed(
    at([long, 0]),
    at([long - HEAD.long, HEAD.half]),
    at([long - HEAD.long, -HEAD.half]),
  );
  return [
    mark('path', { d: pathText(way), fill: 'none', ...ink }),
    mark('path', {
      d: pathText(head),
      ...ink,
      fill: line.look.stroke ?? 'none',
      'stroke-dasharray': undefined,
    }),
  ];
}
