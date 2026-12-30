/** What readers of a schema ask of its parts. */
import type { Reading, Table } from '../written/sqlKeys';
import type { Settings } from './columnTypes';

/** `.notNull()` or `.id`: a name, and what it is called with. */
export type Step = { readonly name: string; readonly args?: readonly Node[] | undefined };
export type Entry = { readonly key: string; readonly value: Node; readonly note?: string };
export type Node =
  | { readonly kind: 'text' | 'number' | 'other'; readonly text: string }
  /** A text in backticks, with what is put in between its parts. `tag` is `sql` for one of SQL. */
  | {
      readonly kind: 'template';
      readonly tag: string;
      readonly parts: readonly string[];
      readonly values: readonly Node[];
    }
  /** `users.id`, or `integer('id').notNull()` */
  | { readonly kind: 'chain'; readonly steps: readonly Step[] }
  | { readonly kind: 'list'; readonly items: readonly Node[] }
  /** What is put in with `...` has that as its key. */
  | { readonly kind: 'record'; readonly entries: readonly Entry[] }
  | {
      readonly kind: 'function';
      readonly params: readonly string[];
      readonly result: Node | undefined;
    };

/** A table with the names that the file has for its columns. */
export type Told = { readonly table: Table; readonly columns: Map<string, string> };
export type Known = {
  /** The tables by what the file calls them. */
  readonly tables: ReadonlyMap<string, Told>;
  readonly reading: Reading;
};

const NONE: Settings = new Map();
export const stepsOf = (node: Node | undefined): readonly Step[] =>
  node?.kind === 'chain' ? node.steps : [];
export const settingsOf = (node: Node | undefined): Settings =>
  node?.kind === 'record' ? new Map(node.entries.map(({ key, value }) => [key, value])) : NONE;
export const itemsOf = (node: Node | undefined): readonly Node[] =>
  node?.kind === 'list' ? node.items : node === undefined ? [] : [node];
export const resultOf = (node: Node | undefined): Node | undefined =>
  node?.kind === 'function' ? node.result : node;
