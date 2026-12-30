/** Data of PlantUML (`@startjson`, `@startyaml`): a table for each object and each list, joined with the ones in it. */
import { DiagramError } from '../file/error';
import { drafting, type Sketch } from '../written/sketch';
import { yamlValue } from './yaml';

const KIND = /^[^\S\n]*@start(?<kind>json|yaml)\b[^\n]*\n/mu;
export const isData = (text: string): boolean => KIND.test(text);
/** More would be no picture any more. */
const MOST = 2000;
/** `#highlight "a" / "b"` */
const ASIDE = /^[^\S\n]*#highlight\b[^\n]*$/gmu;

type Entries = readonly (readonly [name: string, value: unknown])[];
/** What is in an object or a list, and nothing for a plain value. */
function entriesOf(value: unknown): Entries | undefined {
  if (Array.isArray(value)) return value.map((one: unknown, i) => [String(i + 1), one] as const);
  return typeof value === 'object' && value !== null ? Object.entries(value) : undefined;
}
type Signs = ReadonlyMap<unknown, string>;
const SIGNS: Signs = new Map<unknown, string>([
  [true, '☑ true'],
  [false, '☐ false'],
  [null, '␀'],
]);
const saidOf = (value: unknown, signs: Signs): string =>
  signs.get(value) ?? (typeof value === 'string' ? value : JSON.stringify(value));

function parsed(text: string): unknown {
  const { kind } = KIND.exec(text)?.groups ?? {};
  const inner = text.replace(KIND, '').replaceAll(ASIDE, '');
  if (kind === 'yaml') return yamlValue(inner);
  try {
    return JSON.parse(inner);
  } catch {
    throw new DiagramError('the text between @startjson and @endjson is no JSON');
  }
}

/** The tables for a value, joined with each other. */
export function sketchOfData(all: unknown, signs = SIGNS): Sketch {
  const draft = drafting();
  draft.turn('right');
  let count = 0;
  const table = (id: string, label: string, value: Entries): void => {
    const isList = value.every(([name], i) => name === String(i + 1));
    const rows = value.map(([name, one]) => {
      if (entriesOf(one) !== undefined) return isList ? `${name}.` : name;
      return isList ? saidOf(one, signs) : `${name}: ${saidOf(one, signs)}`;
    });
    draft.node(id, { label, shape: 'swimlane', rows: [rows] });
    value.forEach(([name, one], i) => {
      count += 1;
      if (count > MOST) throw new DiagramError('there is too much in the data for a picture');
      const inner = entriesOf(one);
      if (inner === undefined) return;
      const own = id === '' ? name : `${id}.${name}`;
      table(own, isList ? `${label} ${name}` : name, inner);
      draft.edges.push({
        from: id,
        to: own,
        label: '',
        start: 'none',
        end: 'classic',
        fromRow: i,
      });
    });
  };
  const entries = entriesOf(all);
  if (entries === undefined) draft.node('root', { label: saidOf(all, signs) });
  else table('root', Array.isArray(all) ? '[ ]' : '{ }', entries);
  return draft.finish();
}
export const readData = (text: string): Sketch => sketchOfData(parsed(text));
