/** One column of a schema of Drizzle as the drawing has it now. What nobody changed in it stays as it is written. */
import type { WantedColumn, WantedReference } from '../written/sqlWanted';
import type { Context, Place } from './context';
import { stepsOf, type Entry, type Node, type Step } from './nodes';
import type { Fate } from './plan';
import { namesIn } from './script';
import { ANY_COLUMN, type SaidColumn } from './speech';
import { actionOf, keyed, quoted } from './spelling';
import { listOf, newUnit, textOfList } from './units';
import { textOf, valueOf } from './values';

const VALUES = new Set([
  'default',
  'defaultNow',
  'defaultRandom',
  'autoincrement',
  'identity',
  'generatedAlwaysAsIdentity',
  'generatedByDefaultAsIdentity',
]);
/** Settings that belong to the type of the database, and not to how the program takes it. */
const OF_TYPE = new Set([
  'length',
  'precision',
  'scale',
  'withTimezone',
  'fsp',
  'dimensions',
  'unsigned',
]);

export const fieldOf = (owner: string, key: string): string =>
  keyed(key) === key ? `${owner}.${key}` : `${owner}[${keyed(key)}]`;

/** `{ onDelete: 'cascade' }`, or nothing. */
const actionsOf = ({ styled }: Context, { onDelete, onUpdate }: WantedReference): string => {
  const all = [
    ['onDelete', actionOf(onDelete)] as const,
    ['onUpdate', actionOf(onUpdate)] as const,
  ].flatMap(([name, action]) => (action === undefined ? [] : [`${name}: ${action}`]));
  return all.length === 0 ? '' : styled(`{ ${all.join(', ')} }`);
};
/** Whether one table leads to another, over others too. */
function leadsTo({ wanted }: Context, from: string, to: string): boolean {
  const seen = new Set([from]);
  // A set is gone through with all that is put into it on the way
  seen.forEach((name) => {
    wanted.references.forEach((one) => {
      if (one.from === name) seen.add(one.to);
    });
  });
  return seen.has(to);
}
function referring(context: Context, reference: WantedReference): string {
  const { places, byName, speech, dialect } = context;
  const [from, to] = [byName.get(reference.from), byName.get(reference.to)];
  if (from === undefined || to === undefined) return '';
  // Of a table that comes later, or that leads back, TypeScript cannot find out the type by itself
  const isLater = places.indexOf(to) >= places.indexOf(from);
  const isAround = isLater || leadsTo(context, reference.to, reference.from);
  const type = isAround ? `: ${speech.take(ANY_COLUMN[dialect])}` : '';
  const target = fieldOf(to.read.key, to.keys.get(reference.targets[0] ?? '') ?? '');
  const actions = actionsOf(context, reference);
  return `.references(()${type} => ${target}${actions === '' ? '' : `, ${actions}`})`;
}
/** A reference that does something else now, with what it leads to as it is written. */
function acting(context: Context, { args = [], ...step }: Step, wanted: WantedReference): string {
  const { text } = context.file;
  const [given] = args;
  const actions = actionsOf(context, wanted);
  const start = text.slice((step.open ?? step.end) + 1, given?.end);
  return `.references(${start}${actions === '' ? '' : `, ${actions}`})`;
}

const parseRecord = (text: string): { text: string; entries: readonly Entry[] } => {
  const whole = `const x = ${text};`;
  const [found] = namesIn(whole);
  return { text: whole, entries: found?.value.kind === 'record' ? found.value.entries : [] };
};
const modeOf = (entries: readonly Entry[]): string | undefined =>
  textOf(entries.find(({ key }) => key === 'mode')?.value);
/** The settings that a builder had, with what the type asks for now: `mode` and the like stay. */
function mixedSettings(text: string, old: Node, next: string | undefined): string | undefined {
  if (old.kind !== 'record') return next;
  const fresh = parseRecord(next ?? '{}');
  const wanted = new Map(
    fresh.entries.map(({ key, start, end }) => [key, fresh.text.slice(start, end)]),
  );
  const list = listOf(text, old, old.entries);
  const isTurned = [old.entries, fresh.entries].some((one) => modeOf(one) === 'boolean');
  const units = old.entries.flatMap(({ key }, i) => {
    const unit = list.units[i];
    if (unit === undefined) return [];
    const isManaged = OF_TYPE.has(key) || (key === 'mode' && isTurned);
    const now = wanted.get(key);
    wanted.delete(key);
    if (!isManaged) return [unit];
    return now === undefined ? [] : [{ ...unit, raw: now }];
  });
  const all = [...units, ...[...wanted.values()].map((raw) => newUnit(list, raw))];
  return all.length === 0 ? undefined : textOfList({ ...list, units: all });
}

type Piece = { readonly name: string; readonly text: string; readonly step?: Step };
type Way = {
  readonly place: Place;
  readonly column: WantedColumn;
  readonly steps: ReadonlyMap<Step, Fate>;
  /** The key of the table, where it is another one now, and whether that is said with all of it. */
  readonly main?: readonly string[] | undefined;
  readonly isMainBelow: boolean;
  readonly isUnique: boolean;
  readonly references: readonly WantedReference[];
};
const isOf = (...names: readonly string[]): ((piece: Piece) => boolean) => {
  const all = new Set(names);
  return ({ name }) => all.has(name);
};

/** What is said of the column behind its type, but for what its text has already. */
function ended(context: Context, pieces: readonly Piece[], way: Way, said: SaidColumn | undefined) {
  const { column, main, place, isMainBelow, isUnique, references } = way;
  const isKey = place.want.main.includes(column.name);
  const isAlone = isKey && place.want.main.length === 1 && !isMainBelow;
  const has = (name: string): boolean => pieces.some((one) => one.name === name);
  const more: string[] = [];
  const isNew = main !== undefined && isKey;
  if (isNew && isAlone) more.push(said?.main ?? '.primaryKey()');
  // In a key of several columns, only this tells TypeScript that each is there
  if (!has('notNull') && (isKey ? isNew && !isAlone : column.isNeeded)) more.push('.notNull()');
  if (said !== undefined) more.push(said.value);
  if (isUnique) more.push('.unique()');
  more.push(...references.map((one) => referring(context, one)));
  return more.join('');
}
/** A column that the file does not have yet. */
export function newColumn(context: Context, way: Way): string {
  const said = context.columnOf(way.place.want, way.column, way.place.prefix);
  const inside = [context.styled(quoted(way.column.name)), said.settings].filter(
    (one) => one !== undefined,
  );
  const start = `${said.callee}(${inside.join(', ')})${said.more}`;
  return start + ended(context, [], way, said);
}

/** `chain` is what makes the column, wherever in the file that stands. */
export function mendedColumn(context: Context, chain: Node, name: string, way: Way): string {
  const { file, wordsOf, columnOf, styled } = context;
  const { text } = file;
  const { place, column, steps, main } = way;
  const { want } = place;
  const all = stepsOf(chain);
  const at = all.findIndex(({ args }) => args !== undefined);
  const builder = all[at];
  if (builder === undefined) return text.slice(chain.start, chain.end);
  const { args = [], open = builder.end } = builder;
  const { type = '', standard = '' } = column.was ?? {};
  const [before, now] = [wordsOf(want, { ...column, type, standard }), wordsOf(want, column)];
  const isTyped = before[0] !== now[0];
  const said = isTyped || before[1] !== now[1] ? columnOf(want, column, place.prefix) : undefined;

  const own = textOf(valueOf(file.names, args[0]));
  const oldName = own === undefined ? undefined : args[0];
  const spelled =
    name === column.name
      ? oldName && text.slice(oldName.start, oldName.end)
      : styled(quoted(column.name));
  const front = text.slice(all[0]?.start ?? chain.start, open);
  const rest = args.slice(own === undefined ? 0 : 1);
  const made = (): string => {
    if (!isTyped || said === undefined) {
      const [first, last] = [rest[0], args.at(-1)];
      const others = first && last ? text.slice(first.start, last.end) : undefined;
      if (name === column.name) return text.slice(all[0]?.start ?? chain.start, builder.end);
      return `${front}(${[spelled, others].filter((one) => one !== undefined).join(', ')})`;
    }
    const isSame = said.isBuilder && said.callee.split('.').at(-1) === builder.name;
    const settings =
      isSame && rest[0] !== undefined ? mixedSettings(text, rest[0], said.settings) : said.settings;
    const inside = [spelled, settings].filter((one) => one !== undefined).join(', ');
    return `${isSame ? front : said.callee}(${inside})${said.more}`;
  };
  const isKey = want.main.includes(column.name);
  const pieces = all.slice(at + 1).flatMap((step, i): Piece[] => {
    const piece = { name: step.name, step, text: text.slice(all[at + i]?.end, step.end) };
    const fate = steps.get(step);
    if (fate === 'goes') return [];
    if (fate !== undefined && fate !== 'stays')
      return [{ ...piece, text: acting(context, step, fate) }];
    if (isTyped && step.name === 'array') return [];
    if (said !== undefined && VALUES.has(step.name)) return [];
    if (step.name === 'notNull' && !column.isNeeded && !isKey) return [];
    if (step.name === 'primaryKey') {
      if (main !== undefined) return [];
      // That is where SQLite counts up
      return [said === undefined ? piece : { ...piece, text: said.main }];
    }
    return [piece];
  });
  const kept = pieces.map((one) => one.text).join('');
  return made() + kept + ended(context, pieces.filter(isOf('notNull')), way, said);
}
