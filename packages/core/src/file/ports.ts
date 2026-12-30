import { is } from 'valibot';

import type { Point } from '../canvas/geometry';
/** The places of a shape that lines are fixed to: `points=[[0,0.5],[1,0.5,0]]` in a style, as parts of width and height. */
import { tidyPart } from '../canvas/marks';
import { jsonIn, listIn } from '../loose';
import { MOST, numberUpTo } from '../outside';
import type { Find } from './find';

type Ported = { ports?: readonly Point[] };

const PartOf = numberUpTo(MOST.far);
function placeOf(entry: unknown): Point[] {
  const [x, y] = listIn(entry) ?? [];
  return is(PartOf, x) && is(PartOf, y) ? [{ x, y }] : [];
}

export function portsIn(find: Find): Ported {
  // What is no list is kept as it is, and written back so
  const found = listIn(jsonIn(find('points')));
  return found === undefined ? {} : { ports: found.flatMap(placeOf) };
}

export const portsAs = (
  ports: readonly Point[] | undefined,
): Record<string, string | undefined> => ({
  points: ports && JSON.stringify(ports.map(({ x, y }) => [tidyPart(x), tidyPart(y)])),
});
