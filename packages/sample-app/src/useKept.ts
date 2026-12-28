/** What the pages show, and the store behind it. */
import type { Diagram } from 'meguri/preact';
import { useMemo, useRef, useState } from 'preact/hooks';

import { withoutTable } from './design';
import { carried, isSameDatabase } from './draft';
import { written, type All, type Board, type Drawings, type Flow, type Loaded } from './loading';
import { planFor } from './migrate';
import { FIRST, migrationOf, type Told } from './migrations';
import { NOBODY, organizationOf } from './organization';
import { changesOf, isCovered, snapshotOf, spareOf } from './snapshots';
import type { Fresh, Migration, Row, Rows, Run, Snapshot, Store, View } from './store';
import { tablesOf } from './tables';

export type { Board, Flow } from './loading';

/** Nothing waits to be applied any more. */
const DONE = { draft: undefined, code: undefined };

/** With another one under that id, or without it. */
function changed<T>(all: All<T>, id: string, next: T | undefined): All<T> {
  const { [id]: _before, ...others } = all;
  return next === undefined ? others : { ...all, [id]: next };
}

export function useKept(store: Store, loaded: Loaded) {
  const [drawings, setDrawings] = useState<Drawings>(loaded);
  const [rows, setRows] = useState(loaded.rows);
  const [snapshots, setSnapshots] = useState(loaded.snapshots);
  const [migrations, setMigrations] = useState(loaded.migrations);
  const [runs, setRuns] = useState(loaded.runs);
  const [hasFailed, setHasFailed] = useState(false);
  const latestRef = useRef<Drawings>(loaded);
  const rowsRef = useRef(loaded.rows);
  const snapshotsRef = useRef(loaded.snapshots);
  const migrationsRef = useRef(loaded.migrations);
  /** Those that the store does not have yet. */
  const unwrittenRef = useRef<readonly Migration[]>([]);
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
      await tried(async () => {
        const made = unwrittenRef.current;
        await store.writeDesign(written(latestRef.current), made);
        unwrittenRef.current = unwrittenRef.current.filter((one) => !made.includes(one));
      });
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
    const showMigration = (made: Migration): void => {
      const isKnown = migrationsRef.current.some(({ id }) => id === made.id);
      migrationsRef.current = isKnown
        ? migrationsRef.current.map((one) => (one.id === made.id ? made : one))
        : [...migrationsRef.current, made];
      setMigrations(migrationsRef.current);
    };
    /** What the next database changes, for the history. */
    const madeFor = (next: Diagram, told: Told): Migration =>
      migrationOf({ before: latestRef.current.database, after: next }, told, {
        rows: rowsRef.current,
        all: migrationsRef.current,
      });
    /** The store has it: now those go that are too many. */
    const keepSnapshot = async (taken: Snapshot): Promise<void> => {
      const kept = [...snapshotsRef.current, taken];
      const spare = spareOf(kept);
      showSnapshots(kept.filter(({ id }) => !spare.includes(id)));
      await Promise.all(spare.map((id) => store.removeSnapshot(id)));
    };
    /** Another database with its rows. What it was before can be had again. */
    const replace = (
      next: Pick<Drawings, 'database' | 'draft' | 'code' | 'applied'>,
      all: Rows,
      { made, ...told }: Pick<Snapshot, 'why' | 'by'> & { made?: Migration },
    ): Promise<boolean> =>
      tried(async () => {
        await writingRef.current;
        const before = snapshotOf(latestRef.current, rowsRef.current, told);
        const design = written({ ...latestRef.current, ...next });
        const changes = changesOf(rowsRef.current, all);
        await store.replace(design, changes, { before, ...(made && { made }) });
        latestRef.current = { ...latestRef.current, ...next };
        setDrawings(latestRef.current);
        showRows(all);
        if (made) showMigration(made);
        await keepSnapshot(before);
      });
    /** Before the rows of a table change. What cannot be brought back otherwise always gets its own. */
    const guard = async (
      table: string | undefined,
      by?: string,
      isGoing = false,
    ): Promise<void> => {
      if (table === undefined || (!isGoing && isCovered(snapshotsRef.current))) return;
      const { database } = latestRef.current;
      const name = tablesOf(database).find(({ id }) => id === table)?.title ?? '';
      const before = snapshotOf(latestRef.current, rowsRef.current, { why: 'data', name, by });
      await store.takeSnapshot(before);
      await keepSnapshot(before);
    };
    return {
      /** Tries again to keep the drawings. */
      write,
      /** At once, and in the draft too if there is one. */
      changeDatabase(database: Diagram): void {
        const { draft, applied, database: before } = latestRef.current;
        const next = { database, draft: draft && carried(draft, before, database) };
        if (isSameDatabase(before, database)) {
          change(next);
          return;
        }
        const made = madeFor(database, {});
        unwrittenRef.current = [...unwrittenRef.current, made];
        showMigration(made);
        change({ ...next, applied: [...applied, made.id] });
      },
      /** Waits for `applyDraft`. What only stands in another place is no change of the tables. */
      changeDraft: (next: Diagram): void => {
        const isSame = isSameDatabase(latestRef.current.database, next);
        change(isSame ? { ...DONE, database: next } : { draft: next });
      },
      /** What moves the rows into the draft. Without it, only what goes by itself does. */
      changeCode: (code?: string): void => change({ code }),
      /** With the rows that a trial made out of those of `base`. */
      applyDraft: (all: Rows, base: Rows, told: Told): Promise<boolean> => {
        // Somebody filled something in since
        if (base !== rowsRef.current) return Promise.resolve(false);
        const { draft: database = latestRef.current.database, applied } = latestRef.current;
        const made = madeFor(database, told);
        const next = { ...DONE, database, applied: [...applied, made.id] };
        return replace(next, all, { why: 'apply', by: told.by, made });
      },
      /** Takes a migration back that the database has, or applies it again if it was taken back. */
      moveOver: (
        all: Rows,
        base: Rows,
        {
          database,
          migration,
          by,
        }: { database: Diagram; migration: Migration; by?: string | undefined },
      ): Promise<boolean> => {
        if (base !== rowsRef.current) return Promise.resolve(false);
        const { applied } = latestRef.current;
        const isIn = applied.includes(migration.id);
        const next = {
          ...DONE,
          database,
          applied: isIn ? applied.filter((id) => id !== migration.id) : [...applied, migration.id],
        };
        return replace(next, all, { why: isIn ? 'back' : 'apply', by, made: migration });
      },
      /** At once, with all that is in it. */
      removeTable: (table: string, by?: string): Promise<boolean> => {
        const { draft, applied, database: before } = latestRef.current;
        const database = withoutTable(before, table);
        const made = madeFor(database, { by });
        const next = {
          database,
          draft: draft && carried(draft, before, database),
          applied: [...applied, made.id],
        };
        const { rows: left } = planFor(
          { database: before, rows: rowsRef.current, organization: NOBODY },
          database,
        );
        return replace(next, left, { why: 'delete', by, made });
      },
      /** The database as it was, and nothing of what waited to be applied. */
      restore: (
        database: Diagram,
        all: Rows,
        { applied, by }: Pick<Snapshot, 'applied' | 'by'>,
      ): Promise<boolean> =>
        replace({ ...DONE, database, applied: applied ?? [FIRST] }, all, {
          why: 'restore',
          by,
        }),
      takeSnapshot: (name: string, by?: string): Promise<boolean> =>
        tried(async () => {
          const told = { why: 'hand', name, by } as const;
          const taken = snapshotOf(latestRef.current, rowsRef.current, told);
          await store.takeSnapshot(taken);
          showSnapshots([...snapshotsRef.current, taken]);
        }),
      rowsOfSnapshot: (id: string): Promise<Rows> => store.rowsOfSnapshot(id),
      removeSnapshot: (id: string): Promise<boolean> =>
        tried(async () => {
          await store.removeSnapshot(id);
          showSnapshots(snapshotsRef.current.filter((one) => one.id !== id));
        }),
      dropDraft: (): void => change(DONE),
      /** Without a board, it is taken away. What its buttons began goes on. */
      changeBoard: (id: string, board?: Board): void =>
        change({ boards: changed(latestRef.current.boards, id, board) }),
      changeView: (id: string, view?: View): void =>
        change({ views: changed(latestRef.current.views, id, view) }),
      changeFlow: (id: string, flow?: Flow): void =>
        change({ flows: changed(latestRef.current.flows, id, flow) }),
      addRow: (fresh: Fresh): Promise<boolean> =>
        tried(async () => {
          await guard(fresh.table, fresh.by);
          const row = await store.addRow(fresh);
          changeRows(fresh.table, (all) => [...all, row]);
        }),
      putRow: (table: string, row: Row): Promise<boolean> =>
        tried(async () => {
          await guard(table, row.by);
          await store.putRow(table, row);
          changeRows(table, (all) => all.map((one) => (one.id === row.id ? row : one)));
        }),
      removeRows: (table: string, ids: readonly string[], by?: string): Promise<boolean> =>
        tried(async () => {
          await guard(table, by, true);
          await Promise.all(ids.map((id) => store.removeRow(table, id)));
          changeRows(table, (all) => all.filter(({ id }) => !ids.includes(id)));
        }),
      putRun: (run: Run, fresh: readonly Fresh[]): Promise<boolean> =>
        tried(async () => {
          await guard(fresh[0]?.table, run.by);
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
  const { people } = drawings;
  const organization = useMemo(() => organizationOf(people, rows), [people, rows]);
  return { ...drawings, organization, rows, runs, snapshots, migrations, hasFailed, ...actions };
}
export type Kept = ReturnType<typeof useKept>;
