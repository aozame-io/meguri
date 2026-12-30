/** What the boxes of the shapes alone do not show: names beside the shapes, as below logos, and lines that lie on each other. */
import { NO_THING, type ThingId } from '../brands';
import { grow, holdsBox, overlaps, type Box, type Point } from '../canvas/geometry';
import { GIVE, goesOver, standing } from '../draw/crossing';
import type { Laid, Scene } from '../draw/scene';
import { guessed } from '../draw/text';
import { lineTextBox, nameBeside } from '../draw/textBounds';
import { around } from '../shapes/place';
import type { Say } from './check';

/** What is written beside a shape and does not stand free. */
export function checkNames(scene: Scene, say: Say): void {
  const shapes = standing(scene.placed.values());
  const names = shapes.flatMap((placed) => {
    const box = nameBeside(placed, guessed);
    return box === undefined ? [] : [{ placed, id: placed.shape.id, box: grow(box, -GIVE) }];
  });
  names.forEach(({ placed, id, box }, i) => {
    const holders = new Set<string>(around(scene.family, placed.shape).map((one) => one.id));
    names.slice(i + 1).forEach((other) => {
      if (overlaps(box, other.box)) say('look', [id, other.id], 'their names lie on each other');
    });
    shapes.forEach((other) => {
      const own = other.shape.id;
      if (own === id || other.shape.shape === 'group') return;
      const isAround = holders.has(own);
      if (isAround && own === placed.shape.parent && !holdsBox(other.box, box))
        say('look', [id, own], 'its name goes over the edge of what it lies in');
      if (!isAround && !holdsBox(other.box, box) && overlaps(other.box, box))
        say('look', [id, own], 'the name of the first lies on the other');
    });
    scene.lines.forEach((laid) => {
      if ([laid.line.from.thing, laid.line.to.thing].includes(id)) {
        if (goesOver(laid.points, box))
          say('look', [laid.line.id, id], 'the line leaves through the name of its own shape');
        return;
      }
      const text = lineTextBox(laid, guessed);
      if (goesOver(laid.points, box) || (text !== undefined && overlaps(text, box)))
        say('look', [laid.line.id, id], 'the line goes over the name of the shape');
    });
  });
}

/** Shorter than this nobody takes two lines for one. */
const SHARED = 24;
type Piece = { readonly isLevel: boolean; readonly at: number; readonly ends: [number, number] };
/** The parts of a line that go straight across or straight down. */
const piecesOf = ({ points }: Laid): Piece[] =>
  points.slice(1).flatMap((b, i): Piece[] => {
    const a: Point = points[i] ?? b;
    const isLevel = Math.abs(a.y - b.y) < 1;
    if (!isLevel && Math.abs(a.x - b.x) >= 1) return [];
    const [from, to] = isLevel ? [a.x, b.x] : [a.y, b.y];
    return [{ isLevel, at: isLevel ? a.y : a.x, ends: [Math.min(from, to), Math.max(from, to)] }];
  });
const spanOf = (pieces: readonly Piece[]): Box => {
  const [xs, ys] = [true, false].map((isLevel) =>
    pieces.flatMap((one) => (one.isLevel === isLevel ? one.ends : [])),
  );
  const all = [
    [...(xs ?? []), ...pieces.flatMap((one) => (one.isLevel ? [] : [one.at]))],
    [...(ys ?? []), ...pieces.flatMap((one) => (one.isLevel ? [one.at] : []))],
  ];
  const [x, y] = all.map((one) => Math.min(...one));
  const [right, bottom] = all.map((one) => Math.max(...one));
  return {
    x: x ?? 0,
    y: y ?? 0,
    width: (right ?? 0) - (x ?? 0),
    height: (bottom ?? 0) - (y ?? 0),
  };
};

const endOf = (id: ThingId | undefined): string => id ?? NO_THING;
/** Two lines on one way look like one. Those that begin together, or end together, are meant to. */
export function checkWays(scene: Scene, say: Say): void {
  const all = [...scene.lines.values()].map((laid) => {
    const pieces = piecesOf(laid);
    return { line: laid.line, pieces, span: grow(spanOf(pieces), 1) };
  });
  all.forEach((one, i) => {
    all.slice(i + 1).forEach((other) => {
      if (!overlaps(one.span, other.span)) return;
      const [a, b] = [one.line, other.line];
      const isTogether = (['from', 'to'] as const).some((end) => {
        const at = endOf(a[end].thing);
        return at !== NO_THING && at === endOf(b[end].thing);
      });
      const isBothWays =
        endOf(a.from.thing) === endOf(b.to.thing) && endOf(a.to.thing) === endOf(b.from.thing);
      if (isTogether && !isBothWays) return;
      const shared = one.pieces.flatMap((piece) =>
        other.pieces.map((two) =>
          piece.isLevel === two.isLevel && Math.abs(piece.at - two.at) < GIVE
            ? Math.min(piece.ends[1], two.ends[1]) - Math.max(piece.ends[0], two.ends[0])
            : 0,
        ),
      );
      if (Math.max(0, ...shared) > SHARED)
        say('look', [a.id, b.id], 'the lines lie on each other and look like one');
    });
  });
}
