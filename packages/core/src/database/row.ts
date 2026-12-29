/**
 * A column of a table as it stands in one row of the drawing: `NN, UK  mail: text = 'none'  (where we write to)`. The
 * row is all that is known of it, so that it can be typed on the page as well as in the panel.
 */

/**
 * `NN` is for a column that has to be filled in. The columns with the same number after `UK` are unique together, and
 * those with the same one after `IX` are in one index, in the order of the rows or else of a second number: `IX1.2`.
 */
export type ColumnKey = 'PK' | 'FK' | 'NN' | `${'UK' | 'IX'}${string}`;
export type ColumnText = {
  readonly keys: readonly ColumnKey[];
  readonly name: string;
  /** Empty where it is not said. */
  readonly type: string;
  /** What it holds when nothing is given, in the words of SQL. */
  readonly standard?: string | undefined;
  readonly note?: string | undefined;
};
/** The value of a column that counts up by itself. */
export const COUNTS_UP = 'AUTO_INCREMENT';

/** The name in the data of a line under which it says what becomes of the rows when the other one is deleted. */
export const ON_DELETE = 'onDelete';
/** The same when the key of the other one changes. */
export const ON_UPDATE = 'onUpdate';

const KEY = String.raw`(?:PK|FK|NN|(?:UK|IX)(?:\d+(?:\.\d+)?)?)`;
const NOTE = String.raw`\((?<note>(?:[^()]|\([^()]*\))*)\)`;
const KEYED = new RegExp(String.raw`^(?<keys>${KEY}(?:\s*,\s*${KEY})*)\s+(?=\S)`, 'u');
// A value may stand in brackets as well: `id: uuid = (uuid())`
const NOTED = new RegExp(String.raw`(?<!=\s*)\s${NOTE}$`, 'u');
const EVEN = new RegExp(`^${NOTE}$`, 'u');
const isKey = (text: string): text is ColumnKey => new RegExp(`^${KEY}$`, 'u').test(text);

/** The text without the note in brackets at its end, and that note. */
export function noteOf(text: string): { readonly rest: string; readonly note?: string } {
  const found = NOTED.exec(text);
  const note = found?.groups?.['note'];
  return found === null || note === undefined
    ? { rest: text }
    : { rest: text.slice(0, found.index).trim(), note: note.trim() };
}
/** Brackets in a note have to come in pairs, or the row could not be read again. */
const evened = (note: string): string =>
  EVEN.test(`(${note})`) ? note : note.replaceAll('(', '（').replaceAll(')', '）');
export const withNote = (text: string, note = ''): string =>
  note.trim() === '' ? text : `${text}  (${evened(note.replaceAll(/\s+/gu, ' ').trim())})`;

export function columnOf(row: string): ColumnText {
  const text = row.trim();
  const found = KEYED.exec(text);
  const { rest, note } = noteOf(text.slice(found?.[0].length ?? 0));
  const keys = (found?.groups?.['keys'] ?? '').split(',').map((key) => key.trim());
  // The first sign ends the name: a value may have both of them in it
  const typed = /^(?<name>[^:=]*)(?::(?<type>[^=]*))?(?:=(?<standard>.*))?$/su.exec(rest)?.groups;
  const standard = typed?.['standard']?.trim() ?? '';
  return {
    keys: keys.filter(isKey),
    name: (typed?.['name'] ?? rest).trim(),
    type: (typed?.['type'] ?? '').trim(),
    ...(standard === '' ? {} : { standard }),
    ...(note === undefined || note === '' ? {} : { note }),
  };
}
export function rowOfColumn({ keys, name, type, standard = '', note }: ColumnText): string {
  // The end of a value is not to be read as a note
  const value = NOTED.test(standard)
    ? standard.replace(/\s+(?=\((?:[^()]|\([^()]*\))*\)$)/u, '')
    : standard;
  const said = [name, type === '' ? '' : `: ${type}`, value === '' ? '' : ` = ${value}`];
  return withNote(`${keys.length === 0 ? '' : `${keys.join(', ')}  `}${said.join('')}`, note);
}

const ORDER = ['PK', 'FK', 'UK', 'NN', 'IX'];
const placeOfKey = (key: ColumnKey): number => ORDER.findIndex((one) => key.startsWith(one));
/** `own`, with what differs between the other two: what somebody wrote in a row by hand stays there. */
export function mixedRow(own: string, was: string, is: string): string {
  const [mine, before, now] = [columnOf(own), columnOf(was), columnOf(is)];
  const turned = <K extends 'name' | 'type' | 'standard' | 'note'>(name: K): ColumnText[K] =>
    before[name] === now[name] ? mine[name] : now[name];
  const isGone = (key: ColumnKey): boolean => before.keys.includes(key) && !now.keys.includes(key);
  const fresh = now.keys.filter((key) => !before.keys.includes(key) && !mine.keys.includes(key));
  const keys = [...mine.keys.filter((key) => !isGone(key)), ...fresh];
  return rowOfColumn({
    keys: keys.toSorted((a, b) => placeOfKey(a) - placeOfKey(b)),
    name: turned('name'),
    type: turned('type'),
    standard: turned('standard'),
    note: turned('note'),
  });
}
/** The same for the name of a table, which can have a note as well. */
export function mixedTitle(own: string, was: string, is: string): string {
  const [mine, before, now] = [noteOf(own), noteOf(was), noteOf(is)];
  return withNote(
    before.rest === now.rest ? mine.rest : now.rest,
    before.note === now.note ? mine.note : now.note,
  );
}
