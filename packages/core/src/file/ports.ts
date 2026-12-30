import type { Point } from '../canvas/geometry';
/** The places of a shape that lines are fixed to: `points=[[0,0.5],[1,0.5,0]]` in a style, as parts of width and height. */
import { tidyPart } from '../canvas/marks';
import { MOST } from '../outside';
import type { Find } from './find';

type Ported = { ports?: readonly Point[] };

function placeOf(entry: unknown): Point[] {
  if (!Array.isArray(entry)) return [];
  const parts: readonly unknown[] = entry;
  const [x, y] = parts;
  if (typeof x !== 'number' || typeof y !== 'number') return [];
  return Math.max(Math.abs(x), Math.abs(y)) > MOST.far ? [] : [{ x, y }];
}

export function portsIn(find: Find): Ported {
  const text = find('points');
  if (text === undefined) return {};
  try {
    const found: unknown = JSON.parse(text);
    return Array.isArray(found) ? { ports: found.flatMap(placeOf) } : {};
  } catch {
    // Kept as it is, and written back so
    return {};
  }
}

export const portsAs = (
  ports: readonly Point[] | undefined,
): Record<string, string | undefined> => ({
  points: ports && JSON.stringify(ports.map(({ x, y }) => [tidyPart(x), tidyPart(y)])),
});
