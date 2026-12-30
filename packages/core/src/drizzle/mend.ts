/**
 * Writes a schema of Drizzle anew after its drawing was changed. What nobody changed stays as it is written, what the drawing
 * knows nothing of too. The names that the program has for tables and columns stay as well: only what they are called in the
 * database changes, so that the code around them goes on.
 */
import type { Dialect } from '../database/types';
import { swapped, type Swap } from '../written/sqlScript';
import type { Wanted, WantedTable } from '../written/sqlWanted';
import { contextOf, type Context, type Match, type Place } from './context';
import { importing } from './imports';
import { mendedExtras } from './mendExtras';
import { mendedRecord } from './mendRecord';
import { camelCased, RESERVED } from './names';
import { stepsOf, type Entry, type Node, type Span } from './nodes';
import { withNote, noteBack } from './notes';
import { planned } from './plan';
import { parsed, type Parsed } from './read';
import type { Relation } from './relations';
import { CORES } from './speech';
import { FUNCTIONS, naming, quoted } from './spelling';
import { listOf, textOfList } from './units';

/** Where a statement begins, with the comments right above it. */
function fullSpan(text: string, { start, end, noteAt }: Entry): Span {
  const from = noteAt?.start ?? start;
  const above = /(?:^|\n)(?<own>(?:[^\S\n]*\/\/[^\n]*\n)+)[^\S\n]*$/u.exec(text.slice(0, from));
  const own = above?.groups?.['own']?.length ?? 0;
  const past =
    /^[^\S\n]*(?:\/\/[^\n]*)?(?:\n[^\S\n]*(?=\n|$))*\n?/u.exec(text.slice(end))?.[0] ?? '';
  const line = text.lastIndexOf('\n', from - 1) + 1;
  return { start: own > 0 ? line - own : from, end: end + past.length };
}
const statementOf = (file: Parsed, at: Entry): Span => {
  const { start, end } = fullSpan(file.text, at);
  return { start, end };
};

type Begun = {
  readonly text: string;
  readonly matches: ReadonlyMap<string, Match>;
  readonly goneKeys: ReadonlySet<string>;
};
const EXPORTED = /^\s*export\b/mu;
/** Without the tables that are gone, and with an empty one for each that is new. */
function begun(file: Parsed, dialect: Dialect, wanted: Wanted): Begun {
  const { text, tables, entries } = file;
  const matches = new Map<string, Match>();
  const goneKeys = new Set<string>();
  const known = new Set<WantedTable>();
  tables.forEach(({ key, table }) => {
    const renamed = wanted.renames.find(({ was }) => was === table.name);
    const want = wanted.tables.find(({ name }) => name === renamed?.now);
    if (want === undefined || renamed === undefined || known.has(want)) {
      goneKeys.add(key);
      return;
    }
    known.add(want);
    const gone = wanted.goneIn.get(table.name) ?? [];
    matches.set(key, { want, renames: renamed.columns, gone });
  });
  const words = text.match(/[\p{ID_Start}$_][\p{ID_Continue}$]*/gu) ?? [];
  const free = naming([...FUNCTIONS, ...RESERVED, ...words]);
  const start = EXPORTED.test(text) ? 'export ' : '';
  const end = /;[^\S\n]*(?:\n|$)/u.test(text) || !/\n/u.test(text.trim()) ? ';' : '';
  const added = wanted.tables
    .filter((one) => !known.has(one))
    .map((want) => {
      const bare = camelCased(want.name.split('.').at(-1) ?? '');
      const long = camelCased(want.name.replaceAll('.', '_'));
      const key = free(bare, long, `${bare}Table`);
      matches.set(key, { want, renames: new Map(), gone: [] });
      // What makes it is put there with the columns
      return `\n${start}const ${key} = ${CORES[dialect]}Table(${quoted(want.name)}, {})${end}\n`;
    });
  const last = tables.at(-1)?.statement;
  const at = last === undefined ? text.length : fullLine(text, last.end);
  const isOfGone = ({ value }: Entry): boolean => {
    const [step] = stepsOf(value);
    return step?.name === 'relations' && goneKeys.has(stepsOf(step.args?.[0])[0]?.name ?? '');
  };
  const gone = [
    ...tables.filter(({ key }) => goneKeys.has(key)).map(({ statement }) => statement),
    ...entries.filter(isOfGone),
  ];
  const swaps: Swap[] = gone.map((one) => {
    const whole = statementOf(file, one);
    return { start: whole.start, end: whole.end, text: '' };
  });
  const inside = swaps.find((one) => one.start <= at && at < one.end);
  const line = text[at - 1] === '\n' || at === 0 ? '' : '\n';
  const put = { start: inside?.end ?? at, end: inside?.end ?? at, text: line + added.join('') };
  return {
    text: added.length === 0 ? swapped(text, swaps) : swapped(text, [...swaps, put]),
    matches,
    goneKeys,
  };
}
/** Behind the end of the line. */
const fullLine = (text: string, at: number): number => {
  const end = text.indexOf('\n', at);
  return end === -1 ? text.length : end + 1;
};

const partedName = (name: string): readonly [string | undefined, string] => {
  const at = name.lastIndexOf('.');
  return at === -1 ? [undefined, name] : [name.slice(0, at), name.slice(at + 1)];
};
/** What makes the table, where it has another name, and its comment. */
function headSwaps(context: Context, { read, want }: Place): Swap[] {
  const { file, dialect, speech, styled } = context;
  const { plan, statement, table } = read;
  const swaps: Swap[] = [];
  const isNew = want.was === undefined;
  const [literal] = plan.step.args ?? [];
  if ((isNew || table.name !== want.name) && literal !== undefined) {
    const [schema, bare] = dialect === 'sqlite' ? [undefined, want.name] : partedName(want.name);
    const [front, back] = plan.around ?? ['', ''];
    const isAround =
      want.name.startsWith(front) &&
      want.name.endsWith(back) &&
      want.name.length > front.length + back.length;
    const isSame =
      !isNew &&
      (plan.around === undefined ? schema === plan.schema && dialect !== 'sqlite' : isAround);
    const own =
      plan.around !== undefined && isAround && !isNew
        ? want.name.slice(front.length, back === '' ? undefined : -back.length)
        : bare;
    swaps.push({ start: literal.start, end: literal.end, text: styled(quoted(own)) });
    if (!isSame && !(dialect === 'sqlite' && plan.around === undefined && !isNew)) {
      const maker =
        schema === undefined
          ? speech.take(`${CORES[dialect]}Table`)
          : `${speech.schemaFor(schema)}.table`;
      swaps.push({ start: plan.call.start, end: plan.step.open ?? plan.step.end, text: maker });
    }
  }
  if (noteBack(want.note) !== (want.was?.note ?? '')) {
    const { start, noteAt } = statement;
    const from = noteAt?.start ?? start;
    const at = noteAt && { start: 0, end: noteAt.end - from };
    swaps.push({
      start: from,
      end: start,
      text: withNote(file.text.slice(from, start), at, want.note),
    });
  }
  return swaps;
}

function relationSwaps(
  { file }: Context,
  gone: ReadonlySet<Relation>,
  goneKeys: ReadonlySet<string>,
): Swap[] {
  const { text } = file;
  const swaps = [...Map.groupBy(gone, ({ list }) => list)].flatMap(([list, all]): Swap[] => {
    // All of a table that is gone goes below
    if (list.kind !== 'record' || all.some(({ owner }) => goneKeys.has(owner))) return [];
    const own = listOf(text, list, list.entries);
    const units = own.units.filter((_, i) => !all.some(({ entry }) => entry === list.entries[i]));
    return [{ start: list.start, end: list.end, text: textOfList({ ...own, units }) }];
  });
  const listed = file.entries.flatMap(({ value }): Node[] => {
    const [step] = stepsOf(value);
    if (step?.name.startsWith('defineRelations') !== true) return [];
    const [tables, told] = step.args ?? [];
    const inner = told?.kind === 'function' ? told.result : told;
    return [tables, inner].filter((one) => one !== undefined);
  });
  const others = listed.flatMap((node): Swap[] => {
    if (node.kind !== 'record' || !node.entries.some(({ key }) => goneKeys.has(key))) return [];
    const own = listOf(text, node, node.entries);
    // What is changed further inside is put in here as well
    const units = own.units.flatMap((unit, i) => {
      const entry = node.entries[i];
      if (entry === undefined || goneKeys.has(entry.key)) return [];
      const inside = swaps
        .filter(({ start, end }) => start >= entry.start && end <= entry.end)
        .map((one) => ({
          start: one.start - entry.start,
          end: one.end - entry.start,
          text: one.text,
        }));
      return [{ ...unit, raw: swapped(unit.raw, inside) }];
    });
    return [{ start: node.start, end: node.end, text: textOfList({ ...own, units }) }];
  });
  const isInside = (one: Swap): boolean =>
    others.some(({ start, end }) => start <= one.start && one.end <= end);
  return [...swaps.filter((one) => !isInside(one)), ...others];
}

/** `isFirm`: with a key for each reference, even where a relation says it already. */
export function mendedSchema(
  text: string,
  dialect: Dialect,
  wanted: Wanted,
  isFirm: boolean,
): string {
  const { text: start, matches, goneKeys } = begun(parsed(text), dialect, wanted);
  const file = parsed(start);
  const context = contextOf(file, dialect, wanted, matches, goneKeys);
  const { speech, styled } = context;
  const { plans, gone } = planned(context, isFirm);
  const swaps = [...plans].flatMap(([place, plan]) =>
    [
      headSwaps(context, place),
      mendedRecord(context, place, plan),
      mendedExtras(context, place, plan),
    ].flat(),
  );
  const own = [...speech.schemas.values(), ...speech.own.values()].map((one) => styled(one.text));
  const [first] = file.tables;
  const before = first === undefined ? 0 : fullSpan(start, first.statement).start;
  const made = own.length === 0 ? '' : `${own.join('\n')}\n\n`;
  const next = swapped(start, [
    ...relationSwaps(context, gone, goneKeys),
    ...swaps,
    { start: before, end: before, text: made },
  ]);
  return importing(next, text, `drizzle-orm/${CORES[dialect]}-core`, {
    core: speech.taken,
    root: speech.ofRoot,
  });
}
