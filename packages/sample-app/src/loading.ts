/** What the store has, as the pages use it, and the way back. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';

import { firstMigration } from './migrations';
import { NOBODY } from './organization';
import { seed } from './seed';
import type { Design, Migration, Organization, Rows, Run, Snapshot, Store, View } from './store';
import { tablesOf } from './tables';
import { upgraded, VERSION } from './upgrade';

/** Fields and buttons beside each other. */
export type Board = { readonly name: string; readonly form: Diagram };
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
  readonly organization: Organization;
  /** The migrations that the database has, by their ids, from the oldest on. */
  readonly applied: readonly string[];
};
export type Loaded = Drawings & {
  readonly rows: Rows;
  readonly runs: readonly Run[];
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
  organization,
  applied,
}: Drawings): Design => ({
  version: VERSION,
  applied,
  organization,
  views,
  code,
  database: writeDiagram(database),
  draft: draft && writeDiagram(draft),
  boards: Object.fromEntries(
    Object.entries(boards).map(([id, { name, form }]) => [id, { name, form: writeDiagram(form) }]),
  ),
  flows: Object.fromEntries(
    Object.entries(flows).map(([id, { name, drawing }]) => [
      id,
      { name, drawing: writeDiagram(drawing) },
    ]),
  ),
});

export async function load(store: Store): Promise<Loaded> {
  if ((await store.readDesign()) === undefined) await seed(store);
  const kept = await store.readDesign();
  if (kept === undefined) throw new Error('nothing was kept');
  const newer = kept.version === VERSION ? kept : await upgraded(kept);
  // The history begins with the tables that are there
  const first =
    newer.applied === undefined ? [firstMigration(await readDiagram(newer.database))] : [];
  const { applied = first.map(({ id }) => id) } = newer;
  const design = first.length > 0 ? { ...newer, applied } : newer;
  if (design !== kept) await store.writeDesign(design, first);
  const [database, boards, flows, runs, snapshots, migrations] = await Promise.all([
    readDiagram(design.database),
    eachOf(design.boards, async ({ name, form }): Promise<Board> => ({
      name,
      form: await readDiagram(form),
    })),
    eachOf(design.flows, async ({ name, drawing }): Promise<Flow> => ({
      name,
      drawing: await readDiagram(drawing),
    })),
    store.readRuns(),
    store.readSnapshots(),
    store.readMigrations(),
  ]);
  const rows = await Promise.all(
    tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
  );
  const { organization = NOBODY, views = {}, code } = design;
  const draft = design.draft === undefined ? undefined : await readDiagram(design.draft);
  const drawings = { database, draft, code, boards, flows, views, organization, applied };
  return { ...drawings, rows: Object.fromEntries(rows), runs, snapshots, migrations };
}
