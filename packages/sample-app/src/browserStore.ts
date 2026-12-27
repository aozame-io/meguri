/** All of it in this browser (IndexedDB). Nothing is sent. */
import type { Design, Fresh, Migration, Row, Rows, Run, Snapshot, Store } from './store';

const [DESIGN, ROWS, COUNTS, RUNS] = ['design', 'rows', 'counts', 'runs'];
const [SNAPSHOTS, MIGRATIONS] = ['snapshots', 'migrations'];
type Kept = Row & { readonly table: string };
type KeptSnapshot = Omit<Snapshot, 'size'> & { readonly rows: Rows };
const plain = ({ table: _table, ...row }: Kept): Row => row;

const asked = <T>(request: IDBRequest): Promise<T> => {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- ブラウザの型は中身を言わない。書くのはこのファイルだけ
  request.addEventListener('success', () => resolve(request.result as T));
  request.addEventListener('error', () => reject(request.error ?? new Error('not kept')));
  return promise;
};
/** What was written is there only when all of it is. */
const finished = async (all: IDBTransaction): Promise<void> => {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  all.addEventListener('complete', () => resolve(undefined));
  all.addEventListener('abort', () => reject(all.error ?? new Error('not kept')));
  await promise;
};
const opened = (name: string): Promise<IDBDatabase> => {
  const request = indexedDB.open(name, 3);
  request.addEventListener('upgradeneeded', ({ oldVersion }) => {
    const { result } = request;
    // What was kept before stays, and gets what is new
    if (oldVersion < 2) result.createObjectStore(SNAPSHOTS, { keyPath: 'id' });
    result.createObjectStore(MIGRATIONS, { keyPath: 'id' });
    if (oldVersion > 0) return;
    result.createObjectStore(DESIGN);
    result.createObjectStore(ROWS, { keyPath: ['table', 'id'] });
    result.createObjectStore(COUNTS);
    result.createObjectStore(RUNS, { keyPath: 'id' });
  });
  return asked<IDBDatabase>(request);
};

/** Everything that begins with the table: a list comes after every text. */
const ofTable = (table: string): IDBKeyRange => IDBKeyRange.bound([table], [table, []]);
/** The highest number of the rows: the next one comes after it. */
const highestOf = (rows: readonly Row[]): number =>
  rows.reduce((most, { id }) => Math.max(most, Number(id)), 0);
/** One after another, so that each gets the next number of its table. */
const added = (all: IDBTransaction, fresh: readonly Fresh[]): Promise<Row[]> =>
  fresh.reduce<Promise<Row[]>>(async (before, { table, ...own }) => {
    const rows = await before;
    const counts = all.objectStore(COUNTS);
    const count = ((await asked<number | undefined>(counts.get(table))) ?? 0) + 1;
    const row: Row = { ...own, id: String(count) };
    counts.put(count, table);
    all.objectStore(ROWS).put({ ...row, table } satisfies Kept);
    return [...rows, row];
  }, Promise.resolve([]));

/** A copy of all rows, in the same transaction as what comes after it. */
const copied = async (
  all: IDBTransaction,
  { size: _size, ...snapshot }: Snapshot,
): Promise<void> => {
  const kept = await asked<Kept[]>(all.objectStore(ROWS).getAll());
  const tables = Map.groupBy(kept, ({ table }) => table);
  const rows = Object.fromEntries([...tables].map(([table, own]) => [table, own.map(plain)]));
  all.objectStore(SNAPSHOTS).put({ ...snapshot, rows } satisfies KeptSnapshot);
};

export function browserStore(name: string): Store {
  let opening: Promise<IDBDatabase> | undefined;
  const start = async (names: string[], mode: IDBTransactionMode): Promise<IDBTransaction> => {
    opening ??= opened(name);
    try {
      const database = await opening;
      return database.transaction(names, mode);
    } catch (error) {
      // The next try opens it anew
      opening = undefined;
      throw error;
    }
  };
  return {
    async readDesign() {
      const all = await start([DESIGN], 'readonly');
      return asked<Design | undefined>(all.objectStore(DESIGN).get(DESIGN));
    },
    async writeDesign(design, made = []) {
      const all = await start([DESIGN, MIGRATIONS], 'readwrite');
      all.objectStore(DESIGN).put(design, DESIGN);
      made.forEach((one) => {
        all.objectStore(MIGRATIONS).put(one);
      });
      await finished(all);
    },
    async replace(design, rows, { before, made }) {
      const all = await start([DESIGN, ROWS, COUNTS, SNAPSHOTS, MIGRATIONS], 'readwrite');
      await copied(all, before);
      all.objectStore(DESIGN).put(design, DESIGN);
      if (made) all.objectStore(MIGRATIONS).put(made);
      Object.entries(rows).forEach(([table, { put, gone }]) => {
        gone.forEach((id) => {
          all.objectStore(ROWS).delete([table, id]);
        });
        put.forEach((row) => {
          all.objectStore(ROWS).put({ ...row, table } satisfies Kept);
        });
      });
      const counts = all.objectStore(COUNTS);
      await Promise.all(
        Object.entries(rows).map(async ([table, { put }]) => {
          const count = (await asked<number | undefined>(counts.get(table))) ?? 0;
          const highest = highestOf(put);
          if (highest > count) counts.put(highest, table);
        }),
      );
      await finished(all);
    },
    async readMigrations() {
      const all = await start([MIGRATIONS], 'readonly');
      const kept = await asked<Migration[]>(all.objectStore(MIGRATIONS).getAll());
      return kept.toSorted((a, b) => a.number - b.number);
    },
    async readSnapshots() {
      const all = await start([SNAPSHOTS], 'readonly');
      const kept = await asked<KeptSnapshot[]>(all.objectStore(SNAPSHOTS).getAll());
      return kept
        .map(({ rows, ...one }) => Object.assign(one, { size: Object.values(rows).flat().length }))
        .toSorted((a, b) => a.at.localeCompare(b.at));
    },
    async rowsOfSnapshot(id) {
      const all = await start([SNAPSHOTS], 'readonly');
      const kept = await asked<KeptSnapshot | undefined>(all.objectStore(SNAPSHOTS).get(id));
      if (kept === undefined) throw new Error('there is no such snapshot');
      return kept.rows;
    },
    async takeSnapshot(snapshot) {
      const all = await start([ROWS, SNAPSHOTS], 'readwrite');
      await copied(all, snapshot);
      await finished(all);
    },
    async removeSnapshot(id) {
      const all = await start([SNAPSHOTS], 'readwrite');
      all.objectStore(SNAPSHOTS).delete(id);
      await finished(all);
    },
    async rowsOf(table) {
      const all = await start([ROWS], 'readonly');
      const kept = await asked<Kept[]>(all.objectStore(ROWS).getAll(ofTable(table)));
      return kept.map(plain).toSorted((a, b) => Number(a.id) - Number(b.id));
    },
    async addRow(fresh) {
      const all = await start([ROWS, COUNTS], 'readwrite');
      const [row] = await added(all, [fresh]);
      await finished(all);
      if (row === undefined) throw new Error('not kept');
      return row;
    },
    async putRow(table, row) {
      const all = await start([ROWS], 'readwrite');
      all.objectStore(ROWS).put({ ...row, table } satisfies Kept);
      await finished(all);
    },
    async removeRow(table, id) {
      const all = await start([ROWS], 'readwrite');
      all.objectStore(ROWS).delete([table, id]);
      await finished(all);
    },
    async readRuns() {
      const all = await start([RUNS], 'readonly');
      const runs = await asked<Run[]>(all.objectStore(RUNS).getAll());
      return runs.toSorted((a, b) => a.at.localeCompare(b.at));
    },
    async putRun(run, fresh) {
      const all = await start([RUNS, ROWS, COUNTS], 'readwrite');
      all.objectStore(RUNS).put(run);
      const rows = await added(all, fresh);
      await finished(all);
      return rows;
    },
    async removeRun(id) {
      const all = await start([RUNS], 'readwrite');
      all.objectStore(RUNS).delete(id);
      await finished(all);
    },
  };
}
