/**
 * A place to keep things that has no SQL, no joins, no checks and only small transactions, with the limits of DynamoDB: 25 items in a
 * batch, which can stop half way, 100 items and 4 MB in a transaction, 400 KB in an item. That the app works with it shows that
 * `Store` asks for no more. It is no connection to DynamoDB, but one could go the same way.
 */
import type { Design, Fresh, Migration, Row, Run, Snapshot, Store } from '../src/store';

const [BATCH, TOGETHER, ITEM, REQUEST] = [25, 100, 400_000, 4_000_000];
const sizeOf = (text: string): number => new TextEncoder().encode(text).length;
const textOf = (value: unknown): string => (value === undefined ? '' : JSON.stringify(value));
type Write = { readonly key: string; readonly value?: unknown };

/** The DB: items by their keys, in the order of these. */
function limitedDb() {
  const items = new Map<string, string>();
  /** How many writes still work, and what was asked for. */
  const state = { left: Number.POSITIVE_INFINITY, writes: 0 };
  const put = ({ key, value }: Write): void => {
    if (value === undefined) items.delete(key);
    else items.set(key, JSON.stringify(value));
  };
  const checked = (writes: readonly Write[], most: number): void => {
    if (writes.length > most) throw new Error(`too many items: ${String(writes.length)}`);
    if (new Set(writes.map(({ key }) => key)).size < writes.length) throw new Error('item twice');
    const sizes = writes.map(({ key, value }) => sizeOf(key + textOf(value)));
    if (sizes.some((size) => size > ITEM)) throw new Error('item too large');
    if (sizes.reduce((sum, one) => sum + one, 0) > REQUEST) throw new Error('request too large');
  };
  const spend = (): void => {
    state.writes += 1;
    if (state.left <= 0) throw new Error('the DB does not answer');
    state.left -= 1;
  };
  return {
    state,
    async get<T>(key: string): Promise<T | undefined> {
      await Promise.resolve();
      const text = items.get(key);
      return text === undefined ? undefined : (JSON.parse(text) as T);
    },
    async query(start: string): Promise<{ key: string; value: unknown }[]> {
      await Promise.resolve();
      return [...items]
        .filter(([key]) => key.startsWith(start))
        .toSorted(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, text]): { key: string; value: unknown } => ({ key, value: JSON.parse(text) }));
    },
    /** Each item is written or not, for itself. */
    async batch(writes: readonly Write[]): Promise<void> {
      await Promise.resolve();
      checked(writes, BATCH);
      writes.forEach((write) => {
        spend();
        put(write);
      });
    },
    /** All or nothing, and only while the items of `same` are still what they were. */
    async transact(writes: readonly Write[], same: readonly Write[] = []): Promise<void> {
      await Promise.resolve();
      checked(writes, TOGETHER);
      spend();
      if (same.some(({ key, value }) => (items.get(key) ?? '') !== textOf(value)))
        throw new Error('changed');
      writes.forEach(put);
    },
  };
}

/** What a page load begins with: where the design is, and which rows are those of now. */
type Head = { readonly design?: string; readonly rows: string };
const [HEAD, PIECE] = ['head', 100_000];
const rowKey = (rows: string, table: string, id: string): string =>
  `row/${rows}/${table}/${id.padStart(12, '0')}`;
const parted = <T>(all: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, i) =>
    all.slice(i * size, (i + 1) * size),
  );

export function limitedStore() {
  const db = limitedDb();
  const { state } = db;
  /** Many items, one batch after the other. Until something names them, nobody sees them. */
  const writeAll = (writes: readonly Write[]): Promise<void> =>
    parted(writes, BATCH).reduce(async (before, some) => {
      await before;
      await db.batch(some);
    }, Promise.resolve());
  /** Something of any size, in pieces under a name of its own. */
  const putLarge = async (value: unknown): Promise<string> => {
    const id = crypto.randomUUID();
    const text = JSON.stringify(value);
    const pieces = Array.from({ length: Math.ceil(text.length / PIECE) }, (_, i) => ({
      key: `piece/${id}/${String(i).padStart(6, '0')}`,
      value: text.slice(i * PIECE, (i + 1) * PIECE),
    }));
    await writeAll(pieces);
    return id;
  };
  const getLarge = async <T>(id: string): Promise<T> => {
    const pieces = await db.query(`piece/${id}/`);
    return JSON.parse(pieces.map(({ value }) => String(value)).join('')) as T;
  };
  const listed = async <T>(kind: string, order: (a: T, b: T) => number): Promise<T[]> => {
    const names = await db.query(`${kind}/`);
    const all = await Promise.all(names.map(({ value }) => getLarge<T>(String(value))));
    return all.toSorted(order);
  };
  /** With what has to be the same when something is written that goes by it. */
  const headNow = async (): Promise<Head & { same: Write }> => {
    const head = await db.get<Head>(HEAD);
    return { ...(head ?? { rows: 'first' }), same: { key: HEAD, value: head } };
  };
  const countOf = (table: string): Promise<number | undefined> => db.get(`count/${table}`);
  /** What is new comes with its numbers. If somebody took one of them since, or the tables changed, nothing is written. */
  const add = async (fresh: readonly Fresh[], more: readonly Write[] = []): Promise<Row[]> => {
    const { rows, same } = await headNow();
    const tables = [...new Set(fresh.map(({ table }) => table))];
    const before = await Promise.all(
      tables.map(async (table) => ({ table, value: await countOf(table) })),
    );
    const counts = new Map(before.map(({ table, value = 0 }) => [table, value]));
    const made = fresh.map(({ table, ...own }) => {
      const count = (counts.get(table) ?? 0) + 1;
      counts.set(table, count);
      return { table, row: { ...own, id: String(count) } };
    });
    await db.transact(
      [
        ...more,
        ...made.map(({ table, row }) => ({ key: rowKey(rows, table, row.id), value: row })),
        ...[...counts].map(([table, value]) => ({ key: `count/${table}`, value })),
      ],
      [same, ...before.map(({ table, value }) => ({ key: `count/${table}`, value }))],
    );
    return made.map(({ row }) => row);
  };
  const store: Store = {
    async readDesign() {
      const { design } = await headNow();
      return design === undefined ? undefined : getLarge<Design>(design);
    },
    async writeDesign(design, made = []) {
      const { rows, same } = await headNow();
      const migrations = await Promise.all(
        made.map(async (one) => ({ key: `migration/${one.id}`, value: await putLarge(one) })),
      );
      const value: Head = { design: await putLarge(design), rows };
      await db.transact([{ key: HEAD, value }, ...migrations], [same]);
    },
    async replace(design, all, { before, made }) {
      const { same } = await headNow();
      const rows = crypto.randomUUID();
      const tables = Object.entries(all);
      // All that is new is written beside what is there …
      await writeAll(
        tables.flatMap(([table, own]) =>
          own.map((row) => ({ key: rowKey(rows, table, row.id), value: row })),
        ),
      );
      const value: Head = { design: await putLarge(design), rows };
      const snapshot = await putLarge(before);
      const migration = made && (await putLarge(made));
      const counts = await Promise.all(
        tables.map(async ([table, own]) => {
          const count = (await countOf(table)) ?? 0;
          return {
            key: `count/${table}`,
            value: Math.max(count, ...own.map(({ id }) => Number(id))),
          };
        }),
      );
      // … and one small write makes it that of now
      await db.transact(
        [
          { key: HEAD, value },
          { key: `snapshot/${before.id}`, value: snapshot },
          ...(made ? [{ key: `migration/${made.id}`, value: migration }] : []),
          ...counts,
        ],
        [same],
      );
    },
    readMigrations: () => listed<Migration>('migration', (a, b) => a.number - b.number),
    readSnapshots: () => listed<Snapshot>('snapshot', (a, b) => a.at.localeCompare(b.at)),
    async putSnapshot(snapshot) {
      await db.transact([{ key: `snapshot/${snapshot.id}`, value: await putLarge(snapshot) }]);
    },
    removeSnapshot: (id) => db.transact([{ key: `snapshot/${id}` }]),
    async rowsOf(table) {
      const { rows } = await headNow();
      const all = await db.query(`row/${rows}/${table}/`);
      return all.map(({ value }) => value as Row);
    },
    async addRow(fresh) {
      const [row] = await add([fresh]);
      if (row === undefined) throw new Error('not kept');
      return row;
    },
    async putRow(table, row) {
      const { rows, same } = await headNow();
      await db.transact([{ key: rowKey(rows, table, row.id), value: row }], [same]);
    },
    async removeRow(table, id) {
      const { rows, same } = await headNow();
      await db.transact([{ key: rowKey(rows, table, id) }], [same]);
    },
    readRuns: () => listed<Run>('run', (a, b) => a.at.localeCompare(b.at)),
    putRun: async (run, fresh) =>
      add(fresh, [{ key: `run/${run.id}`, value: await putLarge(run) }]),
    removeRun: (id) => db.transact([{ key: `run/${id}` }]),
  };
  return { store, state };
}
