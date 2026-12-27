/** Another place to keep things: that the app works with it shows that the store can be exchanged. */
import type { Design, Fresh, Migration, Row, Rows, Run, Snapshot, Store } from '../src/store';

export function memoryStore() {
  let design: Design | undefined;
  const rows = new Map<string, Row[]>();
  const runs = new Map<string, Run>();
  const counts = new Map<string, number>();
  const migrations = new Map<string, Migration>();
  const snapshots = new Map<string, Snapshot>();
  const copies = new Map<string, Rows>();
  const take = (snapshot: Snapshot): void => {
    snapshots.set(snapshot.id, structuredClone(snapshot));
    copies.set(snapshot.id, structuredClone(Object.fromEntries(rows)));
  };
  const state = { isBroken: false };
  const write = async <T>(work: () => T): Promise<T> => {
    await Bun.sleep(0);
    if (state.isBroken) throw new Error('the store does not answer');
    return work();
  };
  const add = ({ table, ...own }: Fresh): Row => {
    const id = (counts.get(table) ?? 0) + 1;
    const row = { ...own, id: String(id) };
    counts.set(table, id);
    rows.set(table, [...(rows.get(table) ?? []), row]);
    return row;
  };
  const store: Store = {
    readDesign: () => Promise.resolve(design),
    writeDesign: (next, made = []) =>
      write(() => {
        made.forEach((one) => {
          migrations.set(one.id, one);
        });
        design = structuredClone(next);
      }),
    replace: (next, all, { before, made }) =>
      write(() => {
        take(before);
        if (made) migrations.set(made.id, made);
        design = structuredClone(next);
        Object.entries(all).forEach(([table, { put, gone }]) => {
          const others = new Set([...gone, ...put.map(({ id }) => id)]);
          const left = (rows.get(table) ?? []).filter(({ id }) => !others.has(id));
          const now = [...left, ...put].toSorted((a, b) => Number(a.id) - Number(b.id));
          rows.set(table, now);
          counts.set(table, Math.max(counts.get(table) ?? 0, ...put.map(({ id }) => Number(id))));
        });
      }),
    readMigrations: () => Promise.resolve([...migrations.values()]),
    readSnapshots: () => Promise.resolve([...snapshots.values()]),
    rowsOfSnapshot: (id) => Promise.resolve(copies.get(id) ?? {}),
    takeSnapshot: (snapshot) => write(() => take(snapshot)),
    removeSnapshot: (id) =>
      write(() => {
        snapshots.delete(id);
      }),
    rowsOf: (table) => Promise.resolve(rows.get(table) ?? []),
    addRow: (fresh) => write(() => add(fresh)),
    putRow: (table, row) =>
      write(() => {
        const all = rows.get(table) ?? [];
        rows.set(
          table,
          all.map((one) => (one.id === row.id ? row : one)),
        );
      }),
    removeRow: (table, id) =>
      write(() => {
        rows.set(
          table,
          (rows.get(table) ?? []).filter((one) => one.id !== id),
        );
      }),
    readRuns: () => Promise.resolve([...runs.values()]),
    putRun: (run, fresh) =>
      write(() => {
        runs.set(run.id, run);
        return fresh.map(add);
      }),
    removeRun: (id) =>
      write(() => {
        runs.delete(id);
      }),
  };
  return { store, state };
}
