/** The database as it was before, to come back to. */
import { writeDiagram, type Diagram } from 'meguri/preact';

import type { Rows, Snapshot } from './store';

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
  rows,
  applied,
});
/** The ids of those that are too many. What somebody took by hand stays until they delete it. */
export const spareOf = (all: readonly Snapshot[]): string[] =>
  all
    .filter(({ why }) => why !== 'hand')
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .slice(KEPT)
    .map(({ id }) => id);
