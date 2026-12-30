/** What the builders of Drizzle for columns are in SQL. */
import type { Node } from './nodes';

/** Its settings by their names: `{ length: 255 }`. */
export type Settings = ReadonlyMap<string, Node>;
const wordOf = (settings: Settings, name: string): string | undefined => {
  const node = settings.get(name);
  if (node?.kind === 'number' || node?.kind === 'text') return node.text;
  const [step, ...more] = node?.kind === 'chain' ? node.steps : [];
  return more.length === 0 && step?.args === undefined ? step?.name : undefined;
};
const isSet = (settings: Settings, name: string): boolean => wordOf(settings, name) === 'true';
const inBrackets = (...all: readonly (string | undefined)[]): string => {
  const [first] = all;
  return first === undefined ? '' : `(${all.filter((one) => one !== undefined).join(', ')})`;
};

/** Those whose names are not only written another way than in SQL. */
const NAMES: Readonly<Record<string, string>> = {
  doublePrecision: 'double precision',
  datetime2: 'datetime2',
  int2: 'smallint',
  int4: 'integer',
  int8: 'bigint',
};
const zoned = (name: string, settings: Settings): string => {
  const precision = inBrackets(wordOf(settings, 'precision') ?? wordOf(settings, 'fsp'));
  return `${name}${isSet(settings, 'withTimezone') ? 'tz' : ''}${precision}`;
};
/** Those with more in brackets than a length. */
const FORMS: Readonly<Record<string, (settings: Settings) => string>> = {
  timestamp: (settings) => zoned('timestamp', settings),
  time: (settings) => zoned('time', settings),
  datetime: (settings) => zoned('datetime', settings),
  interval: (settings) => {
    const fields = wordOf(settings, 'fields');
    const precision = inBrackets(wordOf(settings, 'precision'));
    return `interval${fields === undefined ? '' : ` ${fields}`}${precision}`;
  },
  geometry: (settings) =>
    `geometry${inBrackets(wordOf(settings, 'type') ?? 'point', wordOf(settings, 'srid'))}`,
  // Yes and no are numbers there: the drawing says what is meant
  integer: (settings) => (wordOf(settings, 'mode') === 'boolean' ? 'boolean' : 'integer'),
};
/** The type that `varchar({ length: 255 })` makes. */
export function sqlTypeOf(builder: string, settings: Settings): string {
  const form = FORMS[builder];
  if (form !== undefined) return form(settings);
  const size =
    wordOf(settings, 'length') ?? wordOf(settings, 'dimensions') ?? wordOf(settings, 'precision');
  const type = `${NAMES[builder] ?? builder.toLowerCase()}${inBrackets(size, wordOf(settings, 'scale'))}`;
  return isSet(settings, 'unsigned') ? `${type} unsigned` : type;
}
