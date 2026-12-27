/** What the pages show, and the store behind it. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';
import { useMemo, useRef, useState } from 'preact/hooks';

import { withoutTable } from './design';
import { carried, isSameDatabase } from './draft';
import { filledIn, planFor } from './migrate';
import { NOBODY } from './organization';
import { seed } from './seed';
import { snapshotOf, spareOf } from './snapshots';
import type {
  Design,
  Fresh,
  Organization,
  Row,
  Rows,
  Run,
  Snapshot,
  Store,
  Values,
  View,
} from './store';
import { tablesOf } from './tables';
import { upgraded, VERSION } from './upgrade';

/** Fields and buttons beside each other. */
export type Board = { readonly name: string; readonly form: Diagram };
export type Flow = { readonly name: string; readonly drawing: Diagram };
type All<T> = Readonly<Record<string, T>>;
type Drawings = {
  readonly database: Diagram;
  /** Changes that the database does not have yet. */
  readonly draft?: Diagram | undefined;
  readonly boards: All<Board>;
  readonly flows: All<Flow>;
  readonly views: All<View>;
  readonly organization: Organization;
};
export type Loaded = Drawings & {
  readonly rows: Rows;
  readonly runs: readonly Run[];
  readonly snapshots: readonly Snapshot[];
};

const eachOf = async <T, U>(all: All<T>, change: (one: T) => U | Promise<U>): Promise<All<U>> =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(all).map(async ([id, one]) => [id, await change(one)] as const),
    ),
  );
const written = ({ database, draft, boards, flows, views, organization }: Drawings): Design => ({
  version: VERSION,
  organization,
  views,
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
  const design = kept.version === VERSION ? kept : await upgraded(kept);
  if (design !== kept) await store.writeDesign(design);
  const [database, boards, flows, runs, snapshots] = await Promise.all([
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
  ]);
  const rows = await Promise.all(
    tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
  );
  const { organization = NOBODY, views = {} } = design;
  const draft = design.draft === undefined ? undefined : await readDiagram(design.draft);
  const drawings = { database, draft, boards, flows, views, organization };
  return { ...drawings, rows: Object.fromEntries(rows), runs, snapshots };
}

/** With another one under that id, or without it. */
function changed<T>(all: All<T>, id: string, next: T | undefined): All<T> {
  const { [id]: _before, ...others } = all;
  return next === undefined ? others : { ...all, [id]: next };
}

export function useKept(store: Store, loaded: Loaded) {
  const [drawings, setDrawings] = useState<Drawings>(loaded);
  const [rows, setRows] = useState(loaded.rows);
  const [snapshots, setSnapshots] = useState(loaded.snapshots);
  const [runs, setRuns] = useState(loaded.runs);
  const [hasFailed, setHasFailed] = useState(false);
  const latestRef = useRef<Drawings>(loaded);
  const rowsRef = useRef(loaded.rows);
  const snapshotsRef = useRef(loaded.snapshots);
  const writingRef = useRef(Promise.resolve());

  const actions = useMemo(() => {
    /** Whether the store did it. If not, the page says so and shows what it did before. */
    const tried = async (work: () => Promise<void>): Promise<boolean> => {
      try {
        await work();
        setHasFailed(false);
        return true;
      } catch (error) {
        console.error(error);
        setHasFailed(true);
        return false;
      }
    };
    /** One after another, so that the last one stays. */
    const writeAfter = async (before: Promise<void>): Promise<void> => {
      await before;
      await tried(() => store.writeDesign(written(latestRef.current)));
    };
    const write = (): void => {
      writingRef.current = writeAfter(writingRef.current);
    };
    const change = (next: Partial<Drawings>): void => {
      latestRef.current = { ...latestRef.current, ...next };
      setDrawings(latestRef.current);
      write();
    };
    const showRows = (next: Rows): void => {
      rowsRef.current = next;
      setRows(next);
    };
    const changeRows = (table: string, next: (rows: readonly Row[]) => readonly Row[]): void =>
      showRows({ ...rowsRef.current, [table]: next(rowsRef.current[table] ?? []) });
    const showSnapshots = (next: readonly Snapshot[]): void => {
      snapshotsRef.current = next;
      setSnapshots(next);
    };
    /** Another database with its rows. What it was before can be had again. */
    const replace = (
      next: Pick<Drawings, 'database' | 'draft'>,
      all: Rows,
      told: Pick<Snapshot, 'why' | 'by'>,
    ): Promise<boolean> =>
      tried(async () => {
        await writingRef.current;
        const before = snapshotOf(latestRef.current.database, rowsRef.current, told);
        // A table that is not there any more has no rows
        const none = Object.fromEntries(Object.keys(rowsRef.current).map((id) => [id, []]));
        const whole = { ...none, ...all };
        await store.replace(written({ ...latestRef.current, ...next }), whole, before);
        latestRef.current = { ...latestRef.current, ...next };
        setDrawings(latestRef.current);
        showRows(whole);
        const kept = [...snapshotsRef.current, before];
        const spare = spareOf(kept);
        showSnapshots(kept.filter(({ id }) => !spare.includes(id)));
        await Promise.all(spare.map((id) => store.removeSnapshot(id)));
      });
    return {
      /** Tries again to keep the drawings. */
      write,
      /** At once, and in the draft too if there is one. */
      changeDatabase(database: Diagram): void {
        const { draft, database: before } = latestRef.current;
        change({ database, draft: draft && carried(draft, before, database) });
      },
      /** Waits for `applyDraft`. What only stands in another place is no change of the tables. */
      changeDraft: (next: Diagram): void => {
        const isSame = isSameDatabase(latestRef.current.database, next);
        change(isSame ? { database: next, draft: undefined } : { draft: next });
      },
      /** With what somebody said for the rows that need it, by the ids of the fields. */
      applyDraft: (said: Values, by?: string): Promise<boolean> => {
        const { draft: database = latestRef.current.database } = latestRef.current;
        const plan = planFor({ ...latestRef.current, rows: rowsRef.current }, database);
        return replace({ database, draft: undefined }, filledIn(plan, said), { why: 'apply', by });
      },
      /** At once, with all that is in it. */
      removeTable: (table: string, by?: string): Promise<boolean> => {
        const { draft, database: before } = latestRef.current;
        const database = withoutTable(before, table);
        const next = { database, draft: draft && carried(draft, before, database) };
        const { rows: left } = planFor({ ...latestRef.current, rows: rowsRef.current }, database);
        return replace(next, left, { why: 'delete', by });
      },
      /** The database as it was, and nothing of what waited to be applied. */
      restore: (database: Diagram, { rows: all }: Snapshot, by?: string): Promise<boolean> =>
        replace({ database, draft: undefined }, all, { why: 'restore', by }),
      takeSnapshot: (name: string, by?: string): Promise<boolean> =>
        tried(async () => {
          const told = { why: 'hand', name, by } as const;
          const taken = snapshotOf(latestRef.current.database, rowsRef.current, told);
          await store.putSnapshot(taken);
          showSnapshots([...snapshotsRef.current, taken]);
        }),
      removeSnapshot: (id: string): Promise<boolean> =>
        tried(async () => {
          await store.removeSnapshot(id);
          showSnapshots(snapshotsRef.current.filter((one) => one.id !== id));
        }),
      dropDraft: (): void => change({ draft: undefined }),
      changeOrganization: (organization: Organization): void => change({ organization }),
      /** Without a board, it is taken away. What its buttons began goes on. */
      changeBoard: (id: string, board?: Board): void =>
        change({ boards: changed(latestRef.current.boards, id, board) }),
      changeView: (id: string, view?: View): void =>
        change({ views: changed(latestRef.current.views, id, view) }),
      changeFlow: (id: string, flow?: Flow): void =>
        change({ flows: changed(latestRef.current.flows, id, flow) }),
      addRow: (fresh: Fresh): Promise<boolean> =>
        tried(async () => {
          const row = await store.addRow(fresh);
          changeRows(fresh.table, (all) => [...all, row]);
        }),
      putRow: (table: string, row: Row): Promise<boolean> =>
        tried(async () => {
          await store.putRow(table, row);
          changeRows(table, (all) => all.map((one) => (one.id === row.id ? row : one)));
        }),
      removeRows: (table: string, ids: readonly string[]): Promise<boolean> =>
        tried(async () => {
          await Promise.all(ids.map((id) => store.removeRow(table, id)));
          changeRows(table, (all) => all.filter(({ id }) => !ids.includes(id)));
        }),
      putRun: (run: Run, fresh: readonly Fresh[]): Promise<boolean> =>
        tried(async () => {
          const made = await store.putRun(run, fresh);
          fresh.forEach(({ table }, i) =>
            changeRows(table, (all) => [...all, ...made.slice(i, i + 1)]),
          );
          setRuns((all) =>
            all.some(({ id }) => id === run.id)
              ? all.map((one) => (one.id === run.id ? run : one))
              : [...all, run],
          );
        }),
      removeRun: (id: string): Promise<boolean> =>
        tried(async () => {
          await store.removeRun(id);
          setRuns((all) => all.filter((one) => one.id !== id));
        }),
    };
  }, [store]);
  return { ...drawings, rows, runs, snapshots, hasFailed, ...actions };
}
export type Kept = ReturnType<typeof useKept>;
