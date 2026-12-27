/**
 * Where the app keeps what is made with it. The pages know only this, so a server can take the place of the browser: write another
 * `Store` and name it in main.ts. All of it is plain JSON, takes its time, and can fail.
 */
import type { Workflow } from 'meguri/preact';

/** What was filled in, by the ids of the columns. */
export type Values = Readonly<Record<string, string>>;
export type Draft = {
  readonly values: Values;
  /** The flow of the moment that it was sent: a later change is only for what is sent then. */
  readonly way: Workflow;
  readonly approvals: number;
  /** It was sent back to be changed. */
  readonly isReturned: boolean;
};
/** The store gives the `id`: numbers from 1 for each table, and none of them twice. */
export type Row = Draft & { readonly id: string };

/** The drawings, as the text of their files. */
export type Design = {
  readonly database: string;
  /** By the ids of the tables. What is left out is made from the columns. */
  readonly boards: Readonly<Record<string, { readonly form?: string; readonly flow?: string }>>;
};

export type Store = {
  /** Nothing before the first `writeDesign`. */
  readonly readDesign: () => Promise<Design | undefined>;
  readonly writeDesign: (design: Design) => Promise<void>;
  /** In the order of their ids. */
  readonly rowsOf: (table: string) => Promise<readonly Row[]>;
  readonly addRow: (table: string, draft: Draft) => Promise<Row>;
  readonly putRow: (table: string, row: Row) => Promise<void>;
  readonly removeRow: (table: string, id: string) => Promise<void>;
};
