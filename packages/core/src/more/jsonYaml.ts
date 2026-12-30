/** Data as a picture: `json` and `yaml`, with a table for each object and each list. */
import { DiagramError } from '../file/error';
import { sketchOfData } from '../plant/data';
import { yamlValue } from '../plant/yaml';
import { directionOf, type Sketch } from '../written/sketch';
import { classes } from '../written/words';
import { graphOn } from './graph';
import type { Kind } from './kind';
import { closeOf, linesOf, type Lines, type TextLine } from './lines';

/** `true` and `null` are shown as they are written. */
const PLAIN: ReadonlyMap<unknown, string> = new Map();
const STATEMENT = /^(?:direction\s+[A-Z]{2}$|(?:classDef|class|style)\s+\S+\s+\S|\S+@\{[^}]*\}$)/u;
/** `retry.steps[0]` as the tables are called: by their names, and in a list by their numbers from 1 on. */
const tableAt = (path: string): string =>
  [
    'root',
    ...[...path.matchAll(/\["(?<quoted>[^"]*)"\]|\[(?<number>\d+)\]|(?<name>[^.[\]$]+)/gu)].map(
      ({ groups = {} }) => {
        const { quoted, number, name } = groups;
        return number === undefined ? (quoted ?? name ?? '') : String(Number(number) + 1);
      },
    ),
  ].join('.');

/** What is said beside the data, and how all looks by that. */
function dressed(sketch: Sketch, statements: readonly TextLine[]): Sketch {
  const worn = classes();
  let { direction } = sketch;
  statements.forEach(({ said }) => {
    const to = directionOf(/^direction\s+(?<to>\S+)$/u.exec(said)?.groups?.['to']);
    if (to !== undefined) direction = to;
    const {
      word = '',
      names = '',
      rest = '',
    } = /^(?<word>class|style)\s+(?<names>\S+(?:\s*,\s*\S+)*)\s+(?<rest>\S.*)$/u.exec(said)
      ?.groups ?? {};
    const paths = names.split(',').map((path) => tableAt(path.trim()));
    worn.read(word === '' ? said : `${word} ${paths.join(',')} ${rest}`);
  });
  const looks = worn.looksOf(sketch.nodes.map(({ id }) => id));
  const nodes = sketch.nodes.map((node) => ({
    ...node,
    look: { ...node.look, ...looks.get(node.id) },
  }));
  if (direction === 'right' || direction === 'left') return { ...sketch, nodes, direction };
  // From a row in the middle, a line down would go over the rows under it
  const edges = sketch.edges.map((edge) => ({ ...edge, fromRow: undefined }));
  return { ...sketch, nodes, edges, direction };
}

/** A value of JSON among the lines, and those that are none. */
function valueIn(text: string, { lines, wrong }: Lines): { value: string; others: TextLine[] } {
  const first = lines.find(({ said }) => !STATEMENT.test(said));
  if (first === undefined) throw new DiagramError('there is no data in the text');
  const [start, lineEnd] = first.at;
  const sign = text[start];
  const pair = sign === '{' ? '{}' : sign === '[' ? '[]' : undefined;
  const [open = '', shut = ''] = pair ?? '';
  const end = pair === undefined ? lineEnd : closeOf(text, start, [open, shut]);
  if (end === undefined) throw wrong(first);
  const others = lines.filter(({ at: [from] }) => from < start || from >= end);
  const unknown = others.find(({ said }) => !STATEMENT.test(said));
  if (unknown !== undefined) throw wrong(unknown);
  return { value: text.slice(start, end), others };
}

const shown = (header: RegExp, read: (text: string, all: Lines) => Sketch): Kind => ({
  header,
  tell(text, home) {
    const sketch = read(text, linesOf(text, header));
    return graphOn(sketch, home, [{ at: [0, text.length] }], []);
  },
  write: () => undefined,
});
export const JSON_DATA = shown(/^json(?:-beta)?(?!\S)/u, (text, all) => {
  const { value, others } = valueIn(text, all);
  try {
    return dressed(sketchOfData(JSON.parse(value), PLAIN), others);
  } catch (error) {
    if (error instanceof SyntaxError) throw new DiagramError('the data in the text is no JSON');
    throw error;
  }
});
export const YAML_DATA = shown(/^yaml(?:-beta)?(?!\S)/u, (text, { head, lines }) => {
  const first = lines.find(({ said }) => !STATEMENT.test(said));
  if (first === undefined) throw new DiagramError('there is no data in the text');
  const statements = lines.slice(0, lines.indexOf(first));
  // The lines before it are left empty, so that a wrong one is told by its number
  const start = text.lastIndexOf('\n', first.at[0]) + 1;
  const before = text.slice(0, Math.max(head.at[1], start)).replaceAll(/[^\n]/gu, '');
  return dressed(
    sketchOfData(yamlValue(`${before.slice(1)}${text.slice(start)}`), PLAIN),
    statements,
  );
});
