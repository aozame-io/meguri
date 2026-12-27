/**
 * Where the app keeps what is made with it. The pages know only this, so a server can take the place of the browser: write another
 * `Store` and name it in main.ts. All of it is plain JSON, takes its time, and can fail.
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
export type Organization = { readonly units: readonly Unit[]; readonly members: readonly Member[] };

/** The drawings, as the text of their files. */
export type Design = {
  /** Of the form that this is kept in: see upgrade.ts. */
  readonly version?: number;
  readonly database: string;
  /** The tables as they will be, while somebody still changes them. */
  readonly draft?: string | undefined;
  /** By their ids. What a button of a board begins is in its form. */
  readonly boards: Readonly<Record<string, { readonly name: string; readonly form: string }>>;
  readonly flows: Readonly<Record<string, { readonly name: string; readonly drawing: string }>>;
  /** Missing where nobody made one. */
  readonly organization?: Organization;
};

export type Store = {
  /** Nothing before the first `writeDesign`. */
  readonly readDesign: () => Promise<Design | undefined>;
  readonly writeDesign: (design: Design) => Promise<void>;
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
