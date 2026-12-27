/** Another place to keep things: that the app works with it shows that the store can be exchanged. */
import type { Design, Row, Store } from '../src/store';

export function memoryStore() {
  let design: Design | undefined;
  const rows = new Map<string, Row[]>();
  const counts = new Map<string, number>();
  const state = { isBroken: false };
  const write = async (work: () => void): Promise<void> => {
    await Bun.sleep(0);
    if (state.isBroken) throw new Error('the store does not answer');
    work();
  };
  const store: Store = {
    readDesign: () => Promise.resolve(design),
    writeDesign: (next) =>
      write(() => {
        design = structuredClone(next);
      }),
    rowsOf: (table) => Promise.resolve(rows.get(table) ?? []),
    async addRow(table, draft) {
      const id = (counts.get(table) ?? 0) + 1;
      const row = { ...draft, id: String(id) };
      await write(() => {
        counts.set(table, id);
        rows.set(table, [...(rows.get(table) ?? []), row]);
      });
      return row;
    },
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
  };
  return { store, state };
}
