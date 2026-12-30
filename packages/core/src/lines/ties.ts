/** Lines that run side by side through a tie, each in a lane of its own, whatever they join. */
import { ThingId, sure } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Line, Page, Shape } from '../model';
import type { Placed } from '../shapes/place';

export const TIE = sure(ThingId, 'tie');
/** From one lane to the next, where the tie says nothing else. */
export const LANE = 6;
export const laneOf = ({ params }: Shape): number => Math.max(0, params['tieSpacing'] ?? LANE);

const known = new WeakMap<Page['things'], ReadonlyMap<ThingId, readonly Line[]>>();
/** The lines through each tie, by their lanes. Those that have none said are in the order of the page. */
export function tiedLines({ things }: Pick<Page, 'things'>): ReadonlyMap<ThingId, readonly Line[]> {
  const before = known.get(things);
  if (before !== undefined) return before;
  const all = things.flatMap((thing) =>
    thing.kind === 'line' ? (thing.ties ?? []).map((tie, i) => ({ tie, i, line: thing })) : [],
  );
  const groups = Map.groupBy(all, ({ tie }) => tie);
  const found = new Map(
    [...groups].map(([tie, members]) => [
      tie,
      members
        .toSorted((a, b) => (a.line.lanes?.[a.i] ?? 0) - (b.line.lanes?.[b.i] ?? 0))
        .map(({ line }) => line),
    ]),
  );
  known.set(things, found);
  return found;
}

/** Where a line goes through its ties, on the sheet. Nothing when it has none that are there. */
export function throughTies(
  line: Line,
  page: Page,
  find: (id: ThingId) => Placed | undefined,
): Point[] | undefined {
  if (line.ties === undefined) return undefined;
  const all = tiedLines(page);
  const points = line.ties.flatMap((id): Point[] => {
    const tie = find(id);
    if (tie === undefined) return [];
    const lines = all.get(id) ?? [];
    const lane = lines.findIndex((one) => one.id === line.id);
    const by = (lane - (lines.length - 1) / 2) * laneOf(tie.shape);
    const { x, y, width, height } = tie.box;
    const isUp = height >= width;
    return [{ x: x + width / 2 + (isUp ? 0 : by), y: y + height / 2 + (isUp ? by : 0) }];
  });
  return points.length === 0 ? undefined : points;
}
