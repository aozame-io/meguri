/** All of it in this browser (IndexedDB). Nothing is sent. */
import type { Design, Row, Store } from './store';

const [DESIGN, ROWS, COUNTS] = ['design', 'rows', 'counts'];
type Kept = Row & { readonly table: string };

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
  const request = indexedDB.open(name, 1);
  request.addEventListener('upgradeneeded', () => {
    const { result } = request;
    result.createObjectStore(DESIGN);
    result.createObjectStore(ROWS, { keyPath: ['table', 'id'] });
    result.createObjectStore(COUNTS);
  });
  return asked<IDBDatabase>(request);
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
    async writeDesign(design) {
      const all = await start([DESIGN], 'readwrite');
      all.objectStore(DESIGN).put(design, DESIGN);
      await finished(all);
    },
    async rowsOf(table) {
      const all = await start([ROWS], 'readonly');
      // A list comes after every text, so this is all that begins with the table
      const range = IDBKeyRange.bound([table], [table, []]);
      const kept = await asked<Kept[]>(all.objectStore(ROWS).getAll(range));
      return kept
        .map(({ table: _table, ...row }): Row => row)
        .toSorted((a, b) => Number(a.id) - Number(b.id));
    },
    async addRow(table, draft) {
      const all = await start([ROWS, COUNTS], 'readwrite');
      const counts = all.objectStore(COUNTS);
      const count = ((await asked<number | undefined>(counts.get(table))) ?? 0) + 1;
      const row: Row = { ...draft, id: String(count) };
      counts.put(count, table);
      all.objectStore(ROWS).put({ ...row, table } satisfies Kept);
      await finished(all);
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
  };
}
