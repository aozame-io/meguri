/** Which reference of SQL each line of a drawing is, and what it leads from and to now. */
import type { ThingId } from '../brands';
import { databaseIn, type Database, type Reference } from '../database/tables';
import type { Thing } from '../model';
import type { Keyed } from './keys';
import type { Table } from './sqlKeys';
import type { SqlRead } from './sqlRead';
import { sameName } from './sqlTokens';
import type { WantedReference } from './sqlWanted';

const ACTIONS = new Set(['CASCADE', 'SET NULL', 'SET DEFAULT', 'RESTRICT', 'NO ACTION']);
const actionOf = (what = ''): string | undefined => {
  const action = what.replaceAll(/\s+/gu, ' ').trim().toUpperCase();
  return ACTIONS.has(action) ? action : undefined;
};
/** What a text calls a column, whatever else it says of it. */
export const rowName = (table: string, column: string): string => `${table}/${column}`;
/** The references of a text that the drawing has a line for, in the order in which it numbers them. */
export const linksIn = ({ references, find }: SqlRead) =>
  references.flatMap((one) => {
    const [from, to] = [find(one.from), find(one.to)];
    return from === undefined || to === undefined ? [] : [{ ...one, from, to }];
  });
export type Link = ReturnType<typeof linksIn>[number];
export const mainOf = ({ columns }: Table): string[] =>
  columns.filter(({ keys }) => keys.has('PK')).map(({ name }) => name);

/** Tables and columns on the page, with those of the text that they are. */
export type Matched = {
  readonly table: Table | undefined;
  readonly columns: ReadonlyMap<string, string>;
};

type LinesOptions = {
  readonly old: Keyed;
  readonly known: ReadonlyMap<string, number>;
  readonly links: readonly Link[];
  readonly matched: ReadonlyMap<string, Matched>;
  readonly wantedNames: ReadonlyMap<string, string>;
};
/** What a reference joins, by the names that `called` gives. */
const joins = (one: Reference, called: (id: ThingId) => string | undefined): string =>
  JSON.stringify(
    [one.from, one.to, ...one.columns, ...one.targets].map((id) => called(id) ?? `? ${id}`),
  );
/** The references that lines on the page stand for, and which line each of them is. */
export function linesOn(
  things: readonly Thing[],
  now: Database,
  { old, known, links, matched, wantedNames }: LinesOptions,
): { lines: string[]; references: WantedReference[] } {
  const tableNames = new Set(old.names.things.values());
  const before = databaseIn(
    { things: old.things },
    new Set(
      old.things
        .filter(({ id }) => tableNames.has(old.names.things.get(id) ?? ''))
        .map(({ id }) => id),
    ),
  );
  const numberOf = (id: string): number | undefined => {
    const key = things.find((one) => one.id === id)?.told?.key;
    return key === undefined ? undefined : known.get(key);
  };
  const rowNames = new Map(
    [...matched.values()].flatMap(({ table, columns }) =>
      [...columns].map(([id, name]) => [id, rowName(table?.name ?? '', name)] as const),
    ),
  );
  const nowCalled = (id: ThingId): string | undefined =>
    matched.get(id)?.table?.name ?? rowNames.get(id);
  const namesOf = (ids: readonly string[]): string[] =>
    ids.flatMap((id) => wantedNames.get(id) ?? []);
  const seen = new Set<number>();
  const found = now.references.flatMap((line): { id: string; reference: WantedReference }[] => {
    const number = numberOf(line.id);
    const link = number === undefined || seen.has(number) ? undefined : links[number];
    if (number !== undefined) seen.add(number);
    const was = before.references.find(({ id }) => old.names.lines.get(id) === String(number));
    const isSame =
      link && was && joins(line, nowCalled) === joins(was, (id) => old.names.things.get(id));
    // Where two tables lead to each other, only the text knows which of them this one begins at
    const isTurned =
      isSame === true &&
      matched.get(line.from)?.table !== link.from &&
      matched.get(line.to)?.table === link.from;
    const one = isTurned ? { ...line, from: line.to, to: line.from } : line;
    const [from, to] = [wantedNames.get(one.from), wantedNames.get(one.to)];
    if (from === undefined || to === undefined) return [];
    const actions = { onDelete: actionOf(one.onDelete), onUpdate: actionOf(one.onUpdate) };
    // The text knows better which columns go together, as long as the line goes where it went
    const own = isSame === true ? linkedNames(link, one, { matched, wantedNames }) : undefined;
    const [columns, targets] = own ?? [namesOf(one.columns), namesOf(one.targets)];
    if (columns.length === 0 || (columns.length !== targets.length && own === undefined)) return [];
    return [{ id: one.id, reference: { from, to, columns, targets, ...actions } }];
  });
  const once = found.filter(
    ({ reference }, i) =>
      found.findIndex((other) => JSON.stringify(other.reference) === JSON.stringify(reference)) ===
      i,
  );
  return { lines: once.map(({ id }) => id), references: once.map(({ reference }) => reference) };
}
/** The columns of a reference in the text, by the names that they have on the page. */
function linkedNames(
  link: Link,
  { from, to }: Reference,
  { matched, wantedNames }: Pick<LinesOptions, 'matched' | 'wantedNames'>,
): [string[], string[]] | undefined {
  const inTable = (id: string, names: readonly string[]): string[] =>
    names.flatMap((name) => {
      const row = [...(matched.get(id)?.columns ?? [])].find(([, one]) => sameName(one, name))?.[0];
      return wantedNames.get(row ?? '') ?? [];
    });
  const said = link.targets.length === 0 ? mainOf(link.to) : link.targets;
  const [columns, targets] = [inTable(from, link.columns), inTable(to, said)];
  return columns.length === link.columns.length && targets.length === said.length
    ? [columns, targets]
    : undefined;
}
