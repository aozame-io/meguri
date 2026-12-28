/**
 * Where the app keeps what is made with it. The pages know only this, so a server can take the place of the browser: write another
 * `Store` and name it in main.ts. All of it is plain JSON, takes its time, and can fail.
 * It needs neither SQL nor joins nor checks of the DB: the app does those.
 */
import type { Workflow } from 'meguri/preact';

/** What was filled in, by the ids of the columns. */
export type Values = Readonly<Record<string, string>>;
/** The store gives the `id`: numbers from 1 for each table, and none of them twice. */
export type Row = {
  readonly id: string;
  readonly values: Values;
  /** Who saved it last, by name. */
  readonly by?: string | undefined;
};
/** What stood in one field of a board when its button was pressed. */
export type Said = {
  /** That of the field. */
  readonly id: string;
  readonly title: string;
  readonly value: string;
  /** The value for the eye, as it was then. */
  readonly text: string;
};
/** One time that a button was pressed, on its way through a flow. */
export type Run = {
  readonly id: string;
  /** When it began, as an ISO text. */
  readonly at: string;
  /** Who pressed the button, by name. */
  readonly by?: string | undefined;
  readonly board: string;
  readonly flow: string;
  readonly said: readonly Said[];
  /** The flow of that moment: a later change is only for what begins then. */
  readonly way: Workflow;
  readonly approvals: number;
  /** Who gave them, by name. */
  readonly approvedBy?: readonly string[];
  /** The steps that kept it in the database already. */
  readonly saved: readonly string[];
  /** It was sent back to be changed. */
  readonly isReturned: boolean;
};
/** A row to be. */
export type Fresh = Omit<Row, 'id'> & { readonly table: string };

export type Unit = { readonly id: string; readonly name: string; readonly parent?: string };
export type Member = {
  readonly id: string;
  readonly name: string;
  readonly unit?: string;
  /** What they are there: `Director`. */
  readonly title?: string;
};
/** Who there is, as the app goes by it: read out of the rows of two tables, see `People`. */
export type Organization = { readonly units: readonly Unit[]; readonly members: readonly Member[] };

/** Which tables the units and the people are in, by the ids of these and of their columns. */
export type People = {
  readonly units: { readonly table: string; readonly name: string; readonly parent: string };
  readonly members: {
    readonly table: string;
    readonly name: string;
    readonly unit: string;
    readonly title: string;
  };
};

/** A table that is put together out of others, to look at. */
export type View = {
  readonly name: string;
  /** The table that it begins at: each row of that is one here. */
  readonly table: string;
  /** Which fields it has, by the ids on the way to each: the columns that refer to the next table, and at last the field. */
  readonly fields: readonly string[];
};
/** The drawings, as the text of their files. */
export type Design = {
  /** Of the form that this is kept in: see upgrade.ts. */
  readonly version?: number;
  readonly database: string;
  /** The tables as they will be, while somebody still changes them. */
  readonly draft?: string | undefined;
  /** The code that moves the rows into them. */
  readonly code?: string | undefined;
  /** By their ids. What a button of a board begins is in its form. */
  readonly boards: Readonly<Record<string, { readonly name: string; readonly form: string }>>;
  readonly flows: Readonly<Record<string, { readonly name: string; readonly drawing: string }>>;
  /** Both are missing where nobody made one. */
  readonly views?: Readonly<Record<string, View>>;
  readonly people?: People;
  /** Before version 8, when the organization was in no table. */
  readonly organization?: Organization;
  /** The migrations that the database has, by their ids, from the oldest on. */
  readonly applied?: readonly string[];
};

/** The rows of the tables, by the ids of these. */
export type Rows = Readonly<Record<string, readonly Row[]>>;
/** What becomes other rows in a table. All else stays as it is. */
export type RowChanges = {
  /** New rows, and those with other values. */
  readonly put: readonly Row[];
  /** The ids of those that go. */
  readonly gone: readonly string[];
};
/** The database as it was at one time: its tables. The store keeps their rows with it, which can be many. */
export type Snapshot = {
  readonly id: string;
  /** As an ISO text. */
  readonly at: string;
  /** What it was taken before, or `hand` for one that somebody took. Of the others only the newest are kept. */
  readonly why: 'apply' | 'back' | 'delete' | 'restore' | 'data' | 'hand';
  /** What somebody called it, or with `data` the table that was to change. */
  readonly name?: string | undefined;
  /** Who used the app then. */
  readonly by?: string | undefined;
  readonly database: string;
  /** How many rows it has. */
  readonly size: number;
  /** The migrations that it had. */
  readonly applied?: readonly string[] | undefined;
};
/** One change of the tables that the database got. It stays in the history, also when the database goes back to before it. */
export type Migration = {
  readonly id: string;
  /** Counted from 1. */
  readonly number: number;
  readonly name: string;
  /** As an ISO text. */
  readonly at: string;
  readonly by?: string | undefined;
  /** The tables before and after, as the text of their drawings. Before the first one there was nothing. */
  readonly from: string;
  readonly to: string;
  /** What it did, in words. */
  readonly changes: readonly Change[];
  /** What somebody said for the rows that needed it, by the ids of the fields. */
  readonly said?: Values | undefined;
  /** The code that moved the rows, with `up`, and with `down` where somebody wrote the way back. */
  readonly code?: string | undefined;
};
export type Change = {
  readonly kind: 'added' | 'gone' | 'other';
  readonly text: string;
};

export type Store = {
  /** Nothing before the first `writeDesign`. */
  readonly readDesign: () => Promise<Design | undefined>;
  /** With the migrations that made it what it is: all of it or nothing. */
  readonly writeDesign: (design: Design, made?: readonly Migration[]) => Promise<void>;
  /**
   * Another database, with what that changes in the rows, by the ids of the tables: all of it or nothing. First it takes the snapshot
   * `before`, as `takeSnapshot` does. New rows never get a number that one had before.
   */
  readonly replace: (
    design: Design,
    rows: Readonly<Record<string, RowChanges>>,
    kept: { readonly before: Snapshot; readonly made?: Migration },
  ) => Promise<void>;
  /** In the order of their numbers. */
  readonly readMigrations: () => Promise<readonly Migration[]>;
  /** From the oldest on, without their rows. */
  readonly readSnapshots: () => Promise<readonly Snapshot[]>;
  readonly rowsOfSnapshot: (id: string) => Promise<Rows>;
  /** Keeps it with a copy of all rows that are there now. The store makes the copy, so none of them has to come here. */
  readonly takeSnapshot: (snapshot: Snapshot) => Promise<void>;
  readonly removeSnapshot: (id: string) => Promise<void>;
  /** In the order of their ids. */
  readonly rowsOf: (table: string) => Promise<readonly Row[]>;
  readonly addRow: (fresh: Fresh) => Promise<Row>;
  readonly putRow: (table: string, row: Row) => Promise<void>;
  readonly removeRow: (table: string, id: string) => Promise<void>;
  /** In the order in which they began. */
  readonly readRuns: () => Promise<readonly Run[]>;
  /** Keeps a run, a new one or one of before, and with it the rows that it brings: all of it or nothing. Gives those rows back in their order. */
  readonly putRun: (run: Run, fresh: readonly Fresh[]) => Promise<readonly Row[]>;
  readonly removeRun: (id: string) => Promise<void>;
};
