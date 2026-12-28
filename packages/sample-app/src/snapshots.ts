/** The database as it was before, to come back to. */
import { writeDiagram, type Diagram } from 'meguri/preact';

import type { Row, RowChanges, Rows, Snapshot } from './store';

/** So many that were taken by themselves stay. A browser has little room. Those of the data do not push out the others. */
export const [KEPT, KEPT_OF_DATA] = [10, 20] as const;
/** What is changed within so many minutes goes back together, or typing in a few rows would push out all of yesterday. */
export const TOGETHER = 5;
/** Whether the last one still stands for the data before a change. */
export function isCovered(all: readonly Snapshot[], now = Date.now()): boolean {
  const last = all.at(-1);
  return last?.why === 'data' && now - Date.parse(last.at) < TOGETHER * 60_000;
}

export const snapshotOf = (
  { database, applied }: { readonly database: Diagram; readonly applied?: readonly string[] },
  rows: Rows,
  told: Pick<Snapshot, 'why' | 'name' | 'by'>,
): Snapshot => ({
  ...told,
  id: crypto.randomUUID(),
  at: new Date().toISOString(),
  database: writeDiagram(database),
  size: Object.values(rows).flat().length,
  applied,
});
/** The ids of those that are too many. What somebody took by hand stays until they delete it. */
export function spareOf(all: readonly Snapshot[]): string[] {
  const newest = all.toSorted((a, b) => b.at.localeCompare(a.at));
  return [
    ...newest.filter(({ why }) => why === 'data').slice(KEPT_OF_DATA),
    ...newest.filter(({ why }) => why !== 'data' && why !== 'hand').slice(KEPT),
  ].map(({ id }) => id);
}

/** What is empty is the same as what is not there. */
const saidIn = ({ values }: Row): string =>
  JSON.stringify(
    Object.entries(values)
      .filter(([, value]) => value !== '')
      .toSorted(([a], [b]) => (a < b ? -1 : 1)),
  );
const isSame = (one: Row | undefined, other: Row): boolean =>
  one !== undefined && one.by === other.by && saidIn(one) === saidIn(other);
/** What makes the rows of `next` out of those of `now`. Tables in which nothing changes are missing, and a DB has nothing to do there. */
export function changesOf(now: Rows, next: Rows): Record<string, RowChanges> {
  const all = [...new Set([...Object.keys(now), ...Object.keys(next)])].map((table) => {
    const { [table]: old = [] } = now;
    const { [table]: rows = [] } = next;
    const known = new Map(old.map((row) => [row.id, row]));
    const left = new Set(rows.map(({ id }) => id));
    const put = rows.filter((row) => !isSame(known.get(row.id), row));
    const gone = old.flatMap(({ id }) => (left.has(id) ? [] : [id]));
    return [table, { put, gone }] as const;
  });
  return Object.fromEntries(all.filter(([, { put, gone }]) => put.length + gone.length > 0));
}
