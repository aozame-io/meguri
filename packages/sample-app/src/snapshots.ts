/** The database as it was before, to come back to. */
import { writeDiagram, type Diagram } from 'meguri/preact';

import type { Row, RowChanges, Rows, Snapshot } from './store';

/** So many that were taken by themselves stay. A browser has little room. */
const KEPT = 10;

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
export const spareOf = (all: readonly Snapshot[]): string[] =>
  all
    .filter(({ why }) => why !== 'hand')
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .slice(KEPT)
    .map(({ id }) => id);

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
