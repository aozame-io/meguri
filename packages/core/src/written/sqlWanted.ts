/** What a drawing wants its SQL to say. */
import type { Dialect } from '../database/types';
import type { Renamed } from './sqlRenamed';
import type { Part, Script } from './sqlScript';

export type WantedColumn = {
  readonly name: string;
  readonly type: string;
  readonly standard: string;
  readonly note: string;
  /** Whether it has to be filled in without being the key. */
  readonly isNeeded: boolean;
  /** What the text said of it until now. */
  readonly was?: { readonly type: string; readonly standard: string; readonly note: string };
};
export type WantedTable = {
  readonly name: string;
  readonly note: string;
  readonly was?: { readonly note: string };
  readonly columns: readonly WantedColumn[];
  /** The columns of the primary key, of the keys that are unique, and of the indexes. */
  readonly main: readonly string[];
  readonly unique: readonly (readonly string[])[];
  readonly indexes: readonly (readonly string[])[];
};
export type WantedReference = {
  readonly from: string;
  readonly to: string;
  readonly columns: readonly string[];
  readonly targets: readonly string[];
  readonly onDelete: string | undefined;
  readonly onUpdate: string | undefined;
};
export type Wanted = {
  readonly dialect: Dialect;
  readonly tables: readonly WantedTable[];
  readonly references: readonly WantedReference[];
  readonly renames: readonly Renamed[];
  /** What is gone, by the names in the old text: tables, and the columns of those that stay. */
  readonly gone: readonly string[];
  readonly goneIn: ReadonlyMap<string, readonly string[]>;
};

const ending = (part: Part): Part => (part.end === '' ? { ...part, end: ';' } : part);
/** With one more statement, behind all but the end of a transaction. */
export function withStatement(script: Script, part: Omit<Part, 'gap' | 'end'>): Script {
  const last = script.parts.at(-1);
  const isEnd = /^(?:COMMIT|END|GO)\b/iu.test(last?.head ?? '');
  const at = script.parts.length - (isEnd ? 1 : 0);
  const before = script.parts[at - 1];
  const gap =
    before === undefined ? '' : before.kind === part.kind && part.kind !== 'table' ? '\n' : '\n\n';
  const [head, tail] = [
    script.parts.slice(0, at).map((one, i) => (i === at - 1 ? ending(one) : one)),
    script.parts.slice(at),
  ];
  return { ...script, parts: [...head, { ...part, gap, end: ';' }, ...tail] };
}
