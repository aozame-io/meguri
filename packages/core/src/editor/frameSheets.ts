/** The frames of a page, one after the other, for printing each on a sheet of its own. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { sceneOf } from '../draw/scene';
import { lettersHere, measureOn } from '../draw/text';
import type { Page } from '../model';
import { familyOf } from '../shapes/place';
import { isFrame } from './frames';

export type FrameSheet = {
  readonly id: ThingId;
  /** Left out for one that is turned: its picture is then as large as it takes. */
  readonly box: Box | undefined;
};
export const hasFrames = ({ things }: Page): boolean => {
  const family = familyOf(things);
  return things.some((thing) => isFrame(family, thing));
};

/** As they are read: row by row, and from left to right. One belongs to a row when it begins above the middle of its first one. */
export function framesOn(page: Page): FrameSheet[] {
  const scene = sceneOf(page, { measure: measureOn(page, lettersHere()), live: false });
  const found = scene.order.flatMap((thing) => {
    const placed = isFrame(scene.family, thing) ? scene.placed.get(thing.id) : undefined;
    return placed === undefined ? [] : [{ id: thing.id, placed }];
  });
  const rows: (typeof found)[] = [];
  found
    .toSorted((a, b) => a.placed.box.y - b.placed.box.y)
    .forEach((one) => {
      const row = rows.at(-1);
      const first = row?.[0]?.placed.box;
      if (first === undefined || one.placed.box.y >= first.y + first.height / 2) rows.push([one]);
      else row?.push(one);
    });
  return rows
    .flatMap((row) => row.toSorted((a, b) => a.placed.box.x - b.placed.box.x))
    .map(({ id, placed }) => ({ id, box: placed.rotation === 0 ? placed.box : undefined }));
}
