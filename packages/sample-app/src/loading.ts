/** What the store has, as the pages use it, and the way back. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';

import { firstMigration } from './migrations';
import { seed } from './seed';
import type { Design, Migration, People, Rows, Snapshot, Store, View } from './store';
import { tablesOf } from './tables';
import { upgrade, VERSION } from './upgrade';

/** Fields and buttons beside each other. */
export type Board = {
  readonly name: string;
  /** What it is for, in the words of who made it: boards can be listed by it. */
  readonly kind?: string;
  readonly form: Diagram;
};
export type Flow = { readonly name: string; readonly drawing: Diagram };
export type All<T> = Readonly<Record<string, T>>;
export type Drawings = {
  readonly database: Diagram;
  /** Changes that the database does not have yet. */
  readonly draft?: Diagram | undefined;
  /** What moves the rows into them, if somebody wrote it. */
  readonly code?: string | undefined;
  readonly boards: All<Board>;
  readonly flows: All<Flow>;
  readonly views: All<View>;
  /** Which tables the organization is in. */
  readonly people: People | undefined;
  /** The migrations that the database has, by their ids, from the oldest on. */
  readonly applied: readonly string[];
};
export type Loaded = Drawings & {
  readonly rows: Rows;
  readonly snapshots: readonly Snapshot[];
  /** All that ever were, from the oldest on. */
  readonly migrations: readonly Migration[];
};

const eachOf = async <T, U>(all: All<T>, change: (one: T) => U | Promise<U>): Promise<All<U>> =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(all).map(async ([id, one]) => [id, await change(one)] as const),
    ),
  );
export const written = ({
  database,
  draft,
  code,
  boards,
  flows,
  views,
  people,
  applied,
}: Drawings): Design => ({
  version: VERSION,
  applied,
  ...(people !== undefined && { people }),
  views,
  code,
  database: writeDiagram(database),
  draft: draft && writeDiagram(draft),
  boards: Object.fromEntries(
    Object.entries(boards).map(([id, board]) => [id, { ...board, form: writeDiagram(board.form) }]),
  ),
  flows: Object.fromEntries(
    Object.entries(flows).map(([id, { name, drawing }]) => [
      id,
      { name, drawing: writeDiagram(drawing) },
    ]),
  ),
});

/** The history begins with the tables that are there. */
async function begun(store: Store, design: Design): Promise<Design> {
  if (design.applied !== undefined) return design;
  const first = firstMigration(await readDiagram(design.database));
  const next = { ...design, applied: [first.id] };
  await store.writeDesign(next, [first]);
  return next;
}
export async function load(store: Store): Promise<Loaded> {
  if ((await store.readDesign()) === undefined) await seed(store);
  const kept = await store.readDesign();
  if (kept === undefined) throw new Error('nothing was kept');
  const design = await upgrade(store, await begun(store, kept));
  const [database, boards, flows, snapshots, migrations] = await Promise.all([
    readDiagram(design.database),
    eachOf(design.boards, async (board): Promise<Board> => ({
      ...board,
      form: await readDiagram(board.form),
    })),
    eachOf(design.flows, async ({ name, drawing }): Promise<Flow> => ({
      name,
      drawing: await readDiagram(drawing),
    })),
    store.readSnapshots(),
    store.readMigrations(),
  ]);
  const rows = await Promise.all(
    tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
  );
  const { people, views = {}, code, applied = [] } = design;
  const draft = design.draft === undefined ? undefined : await readDiagram(design.draft);
  const drawings = { database, draft, code, boards, flows, views, people, applied };
  return { ...drawings, rows: Object.fromEntries(rows), snapshots, migrations };
}
