/** What the pages show, and the store behind it. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';
import { useMemo, useRef, useState } from 'preact/hooks';

import { seed } from './seed';
import type { Design, Draft, Row, Store } from './store';
import { tablesOf, type Rows } from './tables';

/** A form that fills a table. Left out, it is made from the columns, and nobody has to approve. */
export type Board = {
  readonly name: string;
  readonly table: string;
  readonly form?: Diagram;
  /** The id of the flow. */
  readonly flow?: string;
};
export type Flow = { readonly name: string; readonly drawing: Diagram };
type All<T> = Readonly<Record<string, T>>;
type Drawings = {
  readonly database: Diagram;
  readonly boards: All<Board>;
  readonly flows: All<Flow>;
};
export type Loaded = Drawings & { readonly rows: Rows };

const eachOf = async <T, U>(all: All<T>, change: (one: T) => U | Promise<U>): Promise<All<U>> =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(all).map(async ([id, one]) => [id, await change(one)] as const),
    ),
  );
const written = ({ database, boards, flows }: Drawings): Design => ({
  database: writeDiagram(database),
  boards: Object.fromEntries(
    Object.entries(boards).map(([id, { form, ...board }]) => [
      id,
      { ...board, ...(form !== undefined && { form: writeDiagram(form) }) },
    ]),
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
  const design = await store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const [database, boards, flows] = await Promise.all([
    readDiagram(design.database),
    eachOf(design.boards, async ({ form, ...board }): Promise<Board> => ({
      ...board,
      ...(form !== undefined && { form: await readDiagram(form) }),
    })),
    eachOf(design.flows, async ({ name, drawing }): Promise<Flow> => ({
      name,
      drawing: await readDiagram(drawing),
    })),
  ]);
  const rows = await Promise.all(
    tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
  );
  return { database, boards, flows, rows: Object.fromEntries(rows) };
}

/** With another one under that id, or without it. */
function changed<T>(all: All<T>, id: string, next: T | undefined): All<T> {
  const { [id]: _before, ...others } = all;
  return next === undefined ? others : { ...all, [id]: next };
}

export function useKept(store: Store, loaded: Loaded) {
  const [drawings, setDrawings] = useState<Drawings>(loaded);
  const [rows, setRows] = useState(loaded.rows);
  const [hasFailed, setHasFailed] = useState(false);
  const latestRef = useRef<Drawings>(loaded);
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
    const changeRows = (table: string, next: (rows: readonly Row[]) => readonly Row[]): void =>
      setRows((all) => ({ ...all, [table]: next(all[table] ?? []) }));
    return {
      /** Tries again to keep the drawings. */
      write,
      changeDatabase: (database: Diagram): void => change({ database }),
      /** Without a board, it is taken away. What was filled in on it stays in its table. */
      changeBoard: (id: string, board?: Board): void =>
        change({ boards: changed(latestRef.current.boards, id, board) }),
      changeFlow: (id: string, flow?: Flow): void =>
        change({ flows: changed(latestRef.current.flows, id, flow) }),
      addRow: (table: string, draft: Draft): Promise<boolean> =>
        tried(async () => {
          const row = await store.addRow(table, draft);
          changeRows(table, (all) => [...all, row]);
        }),
      putRow: (table: string, row: Row): Promise<boolean> =>
        tried(async () => {
          await store.putRow(table, row);
          changeRows(table, (all) => all.map((one) => (one.id === row.id ? row : one)));
        }),
      removeRow: (table: string, id: string): Promise<boolean> =>
        tried(async () => {
          await store.removeRow(table, id);
          changeRows(table, (all) => all.filter((one) => one.id !== id));
        }),
    };
  }, [store]);
  return { ...drawings, rows, hasFailed, ...actions };
}
export type Kept = ReturnType<typeof useKept>;
/** The flow that a board sends to, if any. */
export function flowOf({ flows }: Pick<Kept, 'flows'>, board: Board | undefined) {
  const flow = flows[board?.flow ?? ''];
  return board?.flow === undefined || flow === undefined
    ? undefined
    : { id: board.flow, drawing: flow.drawing };
}
