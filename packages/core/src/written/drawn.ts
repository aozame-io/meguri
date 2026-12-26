/** Reads what shapes and lines say, in the words that a text has for it. */
import { keyOfArrow } from '../looks';
import { plain, type Line, type Shape, type Thing } from '../model';
import { around, type Family } from '../shapes/place';
import { isTable, TABLE } from '../shapes/tables';
import {
  freeName,
  type SaidEdge,
  type SaidGroup,
  type SaidLook,
  type SaidNode,
  type Saying,
} from './saying';

/** What a kind of text has words for: anything else is told as the nearest that it has. */
export type Tongue = {
  readonly shapeOf: (shape: Shape) => string;
  readonly headOf: (key: string) => string;
};
/** The names that things have in the text, by their ids on the page. */
export type Names = {
  readonly things: ReadonlyMap<string, string>;
  /** Of lines, by the number that each has in the text. */
  readonly lines: ReadonlyMap<string, string>;
};
export type Drawn = { readonly saying: Saying; readonly names: Names };

const lookOf = ({ look, textLook }: Shape | Line): SaidLook => ({
  fill: look.fill ?? 'none',
  stroke: look.stroke ?? 'none',
  strokeWidth: look.strokeWidth,
  isDashed: look.dash.length > 0,
  color: textLook.color,
});
/** As a text is read: without spaces at the ends of its lines. */
const labelOf = (thing: Thing): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

/** Forms that only stand for what lies in them, or that belong to another one. */
const isPart = (family: Family, shape: Shape): boolean => {
  const outer = family.byId.get(shape.parent ?? '');
  return (
    shape.placed !== undefined ||
    shape.shape === 'line' ||
    outer?.kind === 'line' ||
    (outer?.kind === 'shape' && outer.shape !== 'group' && (!outer.container || isTable(outer)))
  );
};
const isBox = (family: Family, shape: Shape): boolean =>
  shape.shape !== TABLE &&
  shape.container &&
  (shape.shape === 'swimlane' ||
    (family.within.get(shape.id) ?? []).some(
      (one) => one.kind === 'shape' && !isPart(family, one),
    ));

/** What the things say that are among `ids`. New ones get names that are not `taken`. */
export function drawnBy(
  family: Family,
  things: readonly Thing[],
  tongue: Tongue,
  known: Names,
  taken: Iterable<string> = [],
): Drawn {
  const names = new Map<string, string>();
  const used = new Set(taken);
  const shapes = things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && !isPart(family, thing),
  );
  const lines = things.filter((thing): thing is Line => thing.kind === 'line');
  const joined = new Set(lines.flatMap(({ from, to }) => [from.thing, to.thing]));
  shapes.forEach((shape) => {
    const own = known.things.get(shape.id);
    // A text beside the others is none of them, as long as nothing goes to it
    const isNote = shape.shape === 'text' && !joined.has(shape.id);
    if (shape.shape === 'group' || (own === undefined && isNote)) return;
    const name = own ?? freeName(labelOf(shape), used);
    used.add(name);
    names.set(shape.id, name);
  });
  const nodes = new Map<string, SaidNode>();
  const groups = new Map<string, SaidGroup>();
  const boxes = new Set(shapes.filter((shape) => isBox(family, shape)).map(({ id }) => id));
  shapes.forEach((shape) => {
    const name = names.get(shape.id);
    if (name === undefined) return;
    const label = labelOf(shape);
    const outer = around(family, shape).find(({ id }) => boxes.has(id));
    const group = outer === undefined ? undefined : names.get(outer.id);
    if (boxes.has(shape.id)) groups.set(name, { label, group });
    else {
      const form = tongue.shapeOf(shape);
      const flipped = form === 'parallelogram' && shape.flipX;
      nodes.set(name, { label, shape: form, flipped, group, look: lookOf(shape) });
    }
  });
  /** The name of the thing that a line ends at, or of the one that this is a part of. */
  const endName = (id: string | undefined): string | undefined => {
    const thing = family.byId.get(id ?? '');
    if (thing === undefined) return undefined;
    return [thing, ...around(family, thing)]
      .map((one) => names.get(one.id))
      .find((one) => one !== undefined);
  };
  const edges = new Map<string, SaidEdge>();
  const lineNames = new Map<string, string>();
  lines.forEach((line) => {
    const [from, to] = [endName(line.from.thing), endName(line.to.thing)];
    if (from === undefined || to === undefined) return;
    const [start, end] = [line.start, line.end].map((arrow) => tongue.headOf(keyOfArrow(arrow)));
    const common = { label: labelOf(line), look: lookOf(line) };
    const key = known.lines.get(line.id) ?? line.id;
    lineNames.set(line.id, key);
    // With a head at its beginning only, it goes the other way. Both ends have the same one, if any
    if (start !== 'none' && end === 'none')
      edges.set(key, { ...common, from: to, to: from, start: 'none', end: start ?? 'none' });
    else
      edges.set(key, {
        ...common,
        from,
        to,
        start: start === 'none' ? 'none' : (end ?? 'none'),
        end: end ?? 'none',
      });
  });
  return { saying: { nodes, groups, edges }, names: { things: names, lines: lineNames } };
}
