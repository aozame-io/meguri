/**
 * What happened to the shapes of a page since it was laid out before. Most edits move a few shapes, and most lines are
 * nowhere near: those need not ask again what is in their way.
 */
import { boxAround, minus, overlaps, type Box, type Point } from '../canvas/geometry';
import { cornersOn, isOnLine, type Family, type Placed } from '../shapes/place';
import { movedAnswers, type Asked } from './obstacles';

export type Changes = {
  /** Around all that changed, as it was and as it is. None when nothing did. */
  readonly over: Box | undefined;
  /** How far all shapes moved, where they all moved alike and did nothing else. */
  readonly together: Point | undefined;
};

type Before = { readonly placed: ReadonlyMap<string, Placed>; readonly family: Family };
/** More changed than the places of the shapes: some came or went, or lie in another container. */
const MANY: Changes = {
  over: { x: -1e300, y: -1e300, width: 2e300, height: 2e300 },
  together: undefined,
};

/** With `near`, only those can have changed, and none came, went or lies in another container. */
export function changesIn(
  { placed: before, family }: Before,
  now: ReadonlyMap<string, Placed>,
  near?: ReadonlySet<string>,
): Changes {
  const corners: Point[] = [];
  let together: Point | undefined;
  let isTogether = true;
  let count = 0;
  // oxlint-disable-next-line no-restricted-syntax -- stops as soon as more changed than is worth telling, at each step of a drag
  for (const id of near ?? now.keys()) {
    const [was, placed] = [before.get(id), now.get(id)];
    if (placed === undefined) continue;
    count += 1;
    if (was === placed) {
      isTogether = false;
      continue;
    }
    if (was?.shape.shape !== placed.shape.shape || was.shape.parent !== placed.shape.parent)
      return MANY;
    corners.push(...cornersOn(was), ...cornersOn(placed));
    const by = minus(placed.box, was.box);
    together ??= by;
    isTogether &&=
      by.x === together.x &&
      by.y === together.y &&
      was.rotation === placed.rotation &&
      was.box.width === placed.box.width &&
      was.box.height === placed.box.height;
  }
  if (near === undefined) {
    // `now` has no labels of lines yet: those are placed after the lines
    // oxlint-disable-next-line no-restricted-syntax -- runs over all shapes from before, at each step of a drag
    for (const { shape } of before.values()) if (!isOnLine(family, shape)) count -= 1;
    if (count !== 0) return MANY;
  } else isTogether &&= count === now.size;
  return { over: boxAround(corners), together: isTogether ? together : undefined };
}

/** What a line that moved by so much is told again for sure, without asking. None when it has to ask. */
export function answersAfter(
  { over, together }: Changes,
  asked: readonly Asked[],
  by: Point,
): readonly Asked[] | undefined {
  if (together !== undefined && together.x === by.x && together.y === by.y)
    return movedAnswers(asked, by);
  const isStill = by.x === 0 && by.y === 0;
  const isNear = asked.some(({ within }) => over !== undefined && overlaps(over, within));
  return isStill && !isNear ? asked : undefined;
}
