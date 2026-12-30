/** The marks of a thing that is drawn again and again, and the box around all of them. */
import { add, boxAround, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, tidyPart, type Mark } from '../canvas/marks';
import { againOf, type Again } from '../repeat';
import { cornersOn, type Placed } from '../shapes/place';

const NOWHERE: Box = { x: 0, y: 0, width: 0, height: 0 };
/** Where the others stand that a thing with a repeat stands for. */
const known = new WeakMap<Placed, readonly Again[]>();
function othersOf(placed: Placed): readonly Again[] {
  const before = known.get(placed);
  if (before !== undefined) return before;
  const { repeats } = placed.shape;
  const made =
    repeats === undefined ? [] : againOf(repeats, boxAround(cornersOn(placed)) ?? NOWHERE);
  known.set(placed, made);
  return made;
}

const pair = ({ x, y }: Point): string => `${String(tidy(x))} ${String(tidy(y))}`;
function transformOf({ by, around, turn, size }: Again): string {
  const parts = [
    ...(by.x === 0 && by.y === 0 ? [] : [`translate(${pair(by)})`]),
    ...(turn === 0 ? [] : [`rotate(${String(tidyPart(turn))} ${pair(around)})`]),
    ...(size === 1
      ? []
      : [
          `translate(${pair(around)})`,
          `scale(${String(tidyPart(size))})`,
          `translate(${pair({ x: -around.x, y: -around.y })})`,
        ]),
  ];
  return parts.join(' ');
}
/** The thing and all others, in the order in which they stand. */
export const repeated = (whole: Mark, placed: Placed, key: string): Mark =>
  mark(
    'g',
    {},
    [
      whole,
      ...othersOf(placed).map((again) => mark('g', { transform: transformOf(again) }, [whole])),
    ],
    key,
  );

/** Where that one has a point of the first. */
export function repeatedAt({ by, around, turn, size }: Again, { x, y }: Point): Point {
  const angle = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle) * size, Math.sin(angle) * size];
  const [dx, dy] = [x - around.x, y - around.y];
  return add(around, add(by, { x: dx * cos - dy * sin, y: dx * sin + dy * cos }));
}
/** A box, and all the places where it is drawn too. */
export function repeatedBox(box: Box, placed: Placed): Box {
  const { x, y, width, height } = box;
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  const all = othersOf(placed).flatMap((again) =>
    corners.map((corner) => repeatedAt(again, corner)),
  );
  return boxAround([...corners, ...all]) ?? box;
}
