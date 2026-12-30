import { readContexts } from './contexts';
/** Colors in the C4 diagrams of Mermaid, which have statements of their own for them. */
import { CONTEXT_GRAMMAR, nameIn } from './contextScribe';
import {
  aliasIn,
  argumentsIn,
  cleanContexts,
  RELATION_STYLE_SLOTS,
  STATEMENT,
  STYLE,
  STYLE_SLOTS,
  valuesIn,
} from './contextWords';
import { parseLines, type LineText } from './lineText';
import { indentIn, indentOf, joinedPieces, newlineOf } from './pieces';
import type { Saying } from './saying';
type Look = Readonly<Partial<Record<'fill' | 'stroke' | 'color', string | undefined>>>;

export const contextLines = (text: string): LineText =>
  parseLines(text, cleanContexts(text), STATEMENT);

type Colors = Readonly<Record<string, string>>;
/** Those of `now` that a text does not say yet. */
const changed = (now: Colors, said: Colors): Colors =>
  Object.fromEntries(
    Object.entries(now).filter(
      ([name, color]) => said[name]?.toLowerCase() !== color.toLowerCase(),
    ),
  );
/** The arguments of a statement about a look with other colors in it. */
function withColors(inner: string, slots: readonly string[], colors: Colors): string {
  const all = argumentsIn(inner).slice(0, slots.length);
  const told = all.map(({ name }, i) => name ?? slots[i] ?? '');
  const own = all.map(({ name, raw }, i) => {
    const color = colors[told[i] ?? ''];
    const value = color === undefined ? raw : `"${color}"`;
    return name === undefined ? value : `$${name}=${value}`;
  });
  const added = Object.entries(colors).filter(([name]) => !told.includes(name));
  return [...own, ...added.map(([name, color]) => `$${name}="${color}"`)].join(', ');
}
const elementColors = (look: Look | undefined): Colors => ({
  bgColor: look?.fill ?? 'none',
  fontColor: look?.color ?? '',
  borderColor: look?.stroke ?? 'none',
});
const lineColors = (look: Look | undefined): Colors => ({
  lineColor: look?.stroke ?? 'none',
  // What a line says is black where nothing else is told
  textColor: look?.color ?? '#000000',
});
/**
 * The text with something in every boundary, as Mermaid wants it: a statement about its look that changes nothing. It
 * goes when something else is there.
 */
export function filled(text: string): string {
  const { head, lines, rest } = contextLines(text);
  const read = lines.map(({ said }) => CONTEXT_GRAMMAR.read(said, undefined));
  /** The boundary that each line stands in. */
  const open: (string | undefined)[] = [];
  const around = read.map(({ kind, id }) => {
    const inside = open.at(-1);
    if (kind === 'open') open.push(id);
    else if (kind === 'end') open.pop();
    return inside;
  });
  const isFiller = (i: number): boolean => {
    const { what, inner = '' } = STYLE.exec(lines[i]?.said ?? '')?.groups ?? {};
    const id = around[i];
    return what === 'Element' && id !== undefined && inner.trim() === nameIn(id);
  };
  const pieces = lines.flatMap(({ gap, raw }, i) => {
    const [before, after] = [read[i - 1], read[i + 1]];
    if (isFiller(i))
      return [{ gap, raw: before?.kind === 'open' && after?.kind === 'end' ? raw : undefined }];
    const id = around[i];
    if (read[i]?.kind !== 'end' || before?.kind !== 'open' || id === undefined)
      return [{ gap, raw }];
    const filler = `UpdateElementStyle(${nameIn(id)})`;
    return [
      { gap: `${newlineOf(text)}${indentOf(gap) ?? ''}  `, raw: filler },
      { gap, raw },
    ];
  });
  return joinedPieces(head, pieces, rest);
}
/** The names of both ends as the text has them, for each relation. */
const pairsIn = ({ lines }: LineText): string[] =>
  lines.flatMap(({ said }) => {
    const { found, kind } = CONTEXT_GRAMMAR.read(said, undefined);
    if (kind !== 'edge') return [];
    const slots = found?.groups?.['index'] === undefined ? ['from', 'to'] : ['index', 'from', 'to'];
    const values = valuesIn(found?.groups?.['inner'] ?? '', slots);
    return [['from', 'to'].map((name) => nameIn(aliasIn(values.get(name)) ?? '')).join(', ')];
  });

/** What the drawing has other colors for than the text, by the names in the text. */
function wantedIn(
  text: string,
  { nodes, edges }: Saying,
  order: readonly string[],
  pairs: readonly string[],
): Map<string, Colors> {
  const sketch = readContexts(text);
  const ofNodes = sketch.nodes.flatMap(({ id, look }) => {
    const node = nodes.get(id);
    return node === undefined
      ? []
      : [[nameIn(id), changed(elementColors(node.look), elementColors(look))] as const];
  });
  const ofLines = pairs.flatMap((pair, i) => {
    const edge = edges.get(order[i] ?? '');
    // One statement is about all that go the same way
    if (edge === undefined || pairs.filter((one) => one === pair).length > 1) return [];
    return [[pair, changed(lineColors(edge.look), lineColors(sketch.edges[i]?.look))] as const];
  });
  return new Map([...ofNodes, ...ofLines].filter(([, colors]) => Object.keys(colors).length > 0));
}

/**
 * The text with the colors of the drawing, and without those of things that are gone. `order` has the keys of the
 * relations as the text tells them.
 */
export function recolored(text: string, now: Saying, order: readonly string[]): string {
  const all = contextLines(text);
  const pairs = pairsIn(all);
  const wanted = wantedIn(text, now, order, pairs);
  const targets = all.lines.map(({ said }) => {
    const { what, inner = '' } = STYLE.exec(said)?.groups ?? {};
    if (what === undefined) return undefined;
    const isLine = what === 'Rel';
    const slots = isLine ? RELATION_STYLE_SLOTS : STYLE_SLOTS;
    const values = valuesIn(inner, slots);
    const about = (isLine ? ['from', 'to'] : ['alias']).map(
      (name) => aliasIn(values.get(name)) ?? '',
    );
    const name = about.map(nameIn).join(', ');
    const [id = ''] = about;
    const isHere = isLine ? pairs.includes(name) : now.nodes.has(id) || now.groups.has(id);
    return { what, inner, slots, isHere, name };
  });
  const pieces = all.lines.map(({ gap, raw }, i) => {
    const target = targets[i];
    if (target === undefined) return { gap, raw };
    if (!target.isHere) return { gap, raw: undefined };
    const colors = wanted.get(target.name);
    const isLast = targets.findLastIndex((one) => one?.name === target.name) === i;
    if (!isLast || colors === undefined) return { gap, raw };
    wanted.delete(target.name);
    return {
      gap,
      raw: `Update${target.what}Style(${withColors(target.inner, target.slots, colors)})`,
    };
  });
  const gap = `${newlineOf(text)}${indentIn(all.lines, '  ')}`;
  const added = [...wanted].map(([name, colors]) => {
    const what = pairs.includes(name) ? 'Rel' : 'Element';
    return { gap, raw: `Update${what}Style(${withColors(name, name.split(', '), colors)})` };
  });
  return joinedPieces(all.head, [...pieces, ...added], all.rest);
}
