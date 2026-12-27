/** Another place to keep things: that the app works with it shows that the store can be exchanged. */
import type { Design, Fresh, Migration, Row, Run, Snapshot, Store } from '../src/store';

export function memoryStore() {
  let design: Design | undefined;
  const rows = new Map<string, Row[]>();
  const runs = new Map<string, Run>();
  const counts = new Map<string, number>();
  const migrations = new Map<string, Migration>();
  const snapshots = new Map<string, Snapshot>();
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
        if (made) migrations.set(made.id, made);
        design = structuredClone(next);
        snapshots.set(before.id, structuredClone(before));
        Object.entries(all).forEach(([table, own]) => {
          rows.set(table, [...own]);
          counts.set(table, Math.max(counts.get(table) ?? 0, ...own.map(({ id }) => Number(id))));
        });
      }),
    readMigrations: () => Promise.resolve([...migrations.values()]),
    readSnapshots: () => Promise.resolve([...snapshots.values()]),
    putSnapshot: (snapshot) =>
      write(() => {
        snapshots.set(snapshot.id, structuredClone(snapshot));
      }),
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
