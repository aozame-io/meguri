/** Another place to keep things: that the app works with it shows that the store can be exchanged. */
import type { Design, Fresh, Row, Run, Store } from '../src/store';

export function memoryStore() {
  let design: Design | undefined;
  const rows = new Map<string, Row[]>();
  const runs = new Map<string, Run>();
  const counts = new Map<string, number>();
  const state = { isBroken: false };
  const write = async <T>(work: () => T): Promise<T> => {
    await Bun.sleep(0);
    if (state.isBroken) throw new Error('the store does not answer');
    return work();
  };
  const add = ({ table, values }: Fresh): Row => {
    const id = (counts.get(table) ?? 0) + 1;
    const row = { id: String(id), values };
    counts.set(table, id);
    rows.set(table, [...(rows.get(table) ?? []), row]);
    return row;
  };
  const store: Store = {
    readDesign: () => Promise.resolve(design),
    writeDesign: (next) =>
      write(() => {
        design = structuredClone(next);
      }),
    rowsOf: (table) => Promise.resolve(rows.get(table) ?? []),
    addRow: (table, values) => write(() => add({ table, values })),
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
