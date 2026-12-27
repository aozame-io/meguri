/** What the pages show, and the store behind it. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';
import { useMemo, useRef, useState } from 'preact/hooks';

import { seed } from './seed';
import type { Design, Draft, Row, Store } from './store';
import { tablesOf, type Rows } from './tables';

/** What was made for a table. What is left out is made from its columns. */
export type Board = { readonly form?: Diagram; readonly flow?: Diagram };
type Drawings = {
  readonly database: Diagram;
  readonly boards: Readonly<Record<string, Board>>;
};
export type Loaded = Drawings & { readonly rows: Rows };

async function readBoard({ form, flow }: Design['boards'][string]): Promise<Board> {
  return {
    ...(form !== undefined && { form: await readDiagram(form) }),
    ...(flow !== undefined && { flow: await readDiagram(flow) }),
  };
}
const written = ({ database, boards }: Drawings): Design => ({
  database: writeDiagram(database),
  boards: Object.fromEntries(
    Object.entries(boards).map(([id, { form, flow }]) => [
      id,
      {
        ...(form !== undefined && { form: writeDiagram(form) }),
        ...(flow !== undefined && { flow: writeDiagram(flow) }),
      },
    ]),
  ),
});

export async function load(store: Store): Promise<Loaded> {
  if ((await store.readDesign()) === undefined) await seed(store);
  const design = await store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const [database, boards] = await Promise.all([
    readDiagram(design.database),
    Promise.all(
      Object.entries(design.boards).map(async ([id, one]) => [id, await readBoard(one)] as const),
    ),
  ]);
  const rows = await Promise.all(
    tablesOf(database).map(async ({ id }) => [id, await store.rowsOf(id)] as const),
  );
  return { database, boards: Object.fromEntries(boards), rows: Object.fromEntries(rows) };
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
      changeBoard(table: string, board: Board): void {
        const { boards } = latestRef.current;
        change({ boards: { ...boards, [table]: board } });
      },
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
