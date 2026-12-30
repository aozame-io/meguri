/** Reads what shapes and lines say, in the words that a text has for it. */
import { NO_COLOR, NO_THING, type ThingId } from '../brands';
import { keyOfArrow } from '../looks';
import { plain, type Line, type Shape, type Thing } from '../model';
import { around, type Family } from '../shapes/place';
import { isTable, TABLE } from '../shapes/tables';
import { plainLook } from '../soft';
import { withNotes } from './notes';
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
  /** The only way that a line can go here: from one end to the other, with this head. */
  readonly onlyHead?: string;
  /** Whether both ends of a line say something by themselves, so that it is never told the other way around. */
  readonly isTwoEnded?: boolean;
  /** Whether the text is read with one space at a time. */
  readonly isTight?: boolean;
  /** For a kind with tables: the rows as they are when they come back from the text, one in each line. */
  readonly rows?: (rows: readonly string[]) => string;
  /** What stands above a name, and the name. */
  readonly titled?: (
    label: string,
    shape: Shape,
  ) => {
    readonly kind: string | undefined;
    readonly label: string;
  };
  /** What a line says, as it comes back from the text. */
  readonly lined?: (label: string) => string;
  /** The name of a group, as it comes back from the text. */
  readonly boxed?: (label: string) => string;
  /** The head of a line that has none, where the text knows no such line. */
  readonly leastHead?: string;
  /** Whether no line can go to a group. */
  readonly hasLoneGroups?: boolean;
  /** Whether notes are told apart from the other shapes, and whether they have to be about one. */
  readonly notes?: 'free' | 'joined';
  /** Whether a shape is only where all begins or ends. Its name goes by the lines at it. */
  readonly isDot?: (shape: Shape) => boolean;
  /** Whether a new thing can be called what it says. */
  readonly isName?: (text: string) => boolean;
};
/** The names that things have in the text, by their ids on the page. */
export type Names = {
  readonly things: ReadonlyMap<ThingId, string>;
  /** Of lines, by the number that each has in the text. */
  readonly lines: ReadonlyMap<ThingId, string>;
};
export type Drawn = { readonly saying: Saying; readonly names: Names };

export const lookOf = (thing: Shape | Line): SaidLook => {
  // The soft colors are those of the editor: the text has nothing to say about them
  const look = plainLook(thing);
  return {
    fill: look.fill ?? NO_COLOR,
    stroke: look.stroke ?? 'none',
    strokeWidth: look.strokeWidth,
    isDashed: look.dash.length > 0,
    color: thing.textLook.color,
  };
};
/** As a text is read: without spaces at the ends of its lines. */
const labelIn = (thing: Thing): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

/** Where all begins or ends in a group. */
const DOT = /^(?:start|end) of /u;
const isLane = (thing: Thing | undefined): thing is Shape =>
  thing?.kind === 'shape' && thing.shape === 'swimlane';
const isRow = ({ shape }: Shape): boolean => shape === 'text' || shape === 'line';
/** Forms that only stand for what lies in them, or that belong to another one. */
const isPart = (family: Family, shape: Shape, tongue: Tongue): boolean => {
  const outer = family.byId.get(shape.parent ?? '');
  return (
    (tongue.rows !== undefined && isLane(outer) && isRow(shape)) ||
    shape.placed !== undefined ||
    shape.shape === 'line' ||
    outer?.kind === 'line' ||
    (outer?.kind === 'shape' && outer.shape !== 'group' && (!outer.container || isTable(outer)))
  );
};
function isBox(family: Family, shape: Shape, tongue: Tongue): boolean {
  if (shape.shape === TABLE || !shape.container) return false;
  if (tongue.rows === undefined && shape.shape === 'swimlane') return true;
  const inner = (family.within.get(shape.id) ?? []).filter(
    (one): one is Shape => one.kind === 'shape',
  );
  // A table stays one, also with another table in it
  const isRows =
    tongue.rows !== undefined &&
    inner.some((one) => one.shape === 'text' && isPart(family, one, tongue));
  // Notes stand outside of all groups there
  const isNote = ({ shape: form }: Shape): boolean => tongue.rows !== undefined && form === 'note';
  return !isRows && inner.some((one) => !isPart(family, one, tongue) && !isNote(one));
}

/** What the things say that are among `ids`. New ones get names that are not `taken`. */
export function drawnBy(
  family: Family,
  things: readonly Thing[],
  tongue: Tongue,
  known: Names,
  taken: Iterable<string> = [],
): Drawn {
  const labelOf = (thing: Thing): string =>
    tongue.isTight === true ? labelIn(thing).replaceAll(/[^\S\n]+/gu, ' ') : labelIn(thing);
  const names = new Map<ThingId, string>();
  const titleOf = (shape: Shape) =>
    tongue.titled?.(labelOf(shape), shape) ?? { kind: undefined, label: labelOf(shape) };
  /** Rows, and texts at the ends of lines: nothing in the text has their names, but both sides count them the same. */
  const parts = new Map<ThingId, string>();
  const used = new Set([...taken, ...known.things.values()]);
  const shapes = things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && !isPart(family, thing, tongue),
  );
  const lines = things.filter((thing): thing is Line => thing.kind === 'line');
  const joined = new Set(lines.flatMap(({ from, to }) => [from.thing, to.thing]));
  /** Notes, and where all begins or ends, have no names that another shape could keep. */
  const isOwn = ({ shape }: Shape, name = ''): boolean =>
    !(tongue.isDot !== undefined && DOT.test(name)) &&
    !(tongue.notes !== undefined && shape !== 'note' && /^note \d+$/u.test(name));
  shapes.forEach((shape) => {
    const before = known.things.get(shape.id);
    const own = isOwn(shape, before) ? before : undefined;
    // A text beside the others is none of them, as long as nothing goes to it
    const isNote = shape.shape === 'text' && !joined.has(shape.id);
    if (shape.shape === 'group' || (own === undefined && isNote)) return;
    // A database has none
    const isUnsaid =
      shape.shape === 'note' && tongue.rows !== undefined && tongue.notes === undefined;
    if (isUnsaid || tongue.isDot?.(shape) === true) return;
    const name = own ?? freeName(titleOf(shape).label, used, tongue.isName);
    used.add(name);
    names.set(shape.id, name);
  });
  const nodes = new Map<string, SaidNode>();
  const groups = new Map<string, SaidGroup>();
  const boxes = new Set(shapes.filter((shape) => isBox(family, shape, tongue)).map(({ id }) => id));
  const groupOf = (shape: Shape): string | undefined =>
    names.get(around(family, shape).find(({ id }) => boxes.has(id))?.id ?? NO_THING);
  const rowsIn = (shape: Shape, name: string): { rows?: string } => {
    if (tongue.rows === undefined || !isLane(shape)) return {};
    const inner = (family.within.get(shape.id) ?? [])
      .filter((one): one is Shape => one.kind === 'shape' && isRow(one))
      .toSorted((a, b) => a.box.y - b.box.y);
    const rows = inner.filter((one) => one.shape === 'text');
    // Those that come from a text find their names there by where they stand
    [rows, inner.filter((one) => one.shape === 'line')].forEach((all, kind) => {
      all.forEach(({ id }, i) => {
        parts.set(id, `${kind === 0 ? 'row' : 'rule'} ${String(i)} of ${name}`);
      });
    });
    return { rows: tongue.rows(rows.map(labelOf)) };
  };
  shapes.forEach((shape) => {
    const name = names.get(shape.id);
    if (name === undefined) return;
    const group = groupOf(shape);
    if (boxes.has(shape.id)) {
      const own = labelOf(shape);
      groups.set(name, { label: tongue.boxed?.(own) ?? titleOf(shape).label, group });
    } else {
      const { label, kind } = titleOf(shape);
      const form = tongue.shapeOf(shape);
      const flipped = form === 'parallelogram' && shape.flipX;
      const node = { label, shape: form, flipped, group, look: lookOf(shape) };
      nodes.set(name, { ...node, ...(kind === undefined ? {} : { kind }), ...rowsIn(shape, name) });
    }
  });
  const dots = new Map<string, SaidNode>();
  /** The name of the thing that a line ends at, or of the one that this is a part of. */
  const endName = (id: string | undefined, side: 'start' | 'end'): string | undefined => {
    const thing = family.byId.get(id ?? '');
    if (thing === undefined) return undefined;
    if (thing.kind === 'shape' && tongue.isDot?.(thing) === true && things.includes(thing)) {
      const group = groupOf(thing);
      const own = known.things.get(thing.id)?.replace(DOT, '');
      // Parts of a state that run beside others have dots of their own
      const home = group ?? '';
      const name = `${side} of ${own?.replace(/ \d+$/u, '') === home ? own : home}`;
      dots.set(name, { label: '', shape: side, flipped: false, group, look: lookOf(thing) });
      return name;
    }
    return [thing, ...around(family, thing)]
      .map((one) => names.get(one.id))
      .find((one) => one !== undefined);
  };
  /** What stands beside the ends of a line. */
  const endTexts = (line: Line, key: string): Pick<SaidEdge, 'startLabel' | 'endLabel'> => {
    if (tongue.isTwoEnded !== true) return {};
    const texts = (family.within.get(line.id) ?? []).filter(
      (one): one is Shape =>
        one.kind === 'shape' && one.placed !== undefined && labelOf(one) !== '',
    );
    const [startText, endText] = [
      texts.find(({ placed }) => (placed?.x ?? 0) < 0),
      texts.find(({ placed }) => (placed?.x ?? 0) > 0),
    ];
    if (startText !== undefined) parts.set(startText.id, `start:${key}`);
    if (endText !== undefined) parts.set(endText.id, `end:${key}`);
    return {
      startLabel: startText && labelOf(startText),
      endLabel: endText && labelOf(endText),
    };
  };
  /** Whether no text says it: when one of the two is where all begins or ends in a group that the other one is not in. */
  const isApart = (...ends: readonly [string, string]): boolean => {
    if (tongue.hasLoneGroups === true && ends.some((name) => groups.has(name))) return true;
    const homes = ends.flatMap(
      (name) => /^(?:start|end) of (?<home>.*)$/su.exec(name)?.groups?.['home'] ?? [],
    );
    const [home] = homes;
    if (home === undefined || tongue.isDot === undefined) return false;
    return (
      homes.some((one) => one !== home) ||
      ends.some((name) => {
        const group = (nodes.get(name) ?? dots.get(name) ?? groups.get(name))?.group ?? '';
        return group !== home.replace(/ \d+$/u, '');
      })
    );
  };
  const headAt = (head: string): string => (head === 'none' ? (tongue.leastHead ?? head) : head);
  const edges = new Map<string, SaidEdge>();
  const lineNames = new Map<ThingId, string>();
  lines.forEach((line) => {
    const heads = [line.start, line.end].map((arrow) => tongue.headOf(keyOfArrow(arrow)));
    const [start = 'none', end = 'none'] = heads;
    // With a head at its beginning only, it goes the other way. Both ends have the same one, if any
    const isTurned = tongue.isTwoEnded !== true && start !== 'none' && end === 'none';
    const [first, last] = isTurned
      ? [line.to.thing, line.from.thing]
      : [line.from.thing, line.to.thing];
    const [from, to] = [endName(first, 'start'), endName(last, 'end')];
    if (from === undefined || to === undefined || isApart(from, to)) return;
    [[from, first] as const, [to, last] as const].forEach(([name, id = NO_THING]) => {
      const dot = dots.get(name);
      if (dot === undefined) return;
      names.set(id, name);
      nodes.set(name, dot);
    });
    const key = known.lines.get(line.id) ?? line.id;
    lineNames.set(line.id, key);
    const both = tongue.isTwoEnded === true ? start : start === 'none' || isTurned ? 'none' : end;
    edges.set(key, {
      from,
      to,
      label: tongue.lined?.(labelOf(line)) ?? labelOf(line),
      look: lookOf(line),
      start: tongue.onlyHead === undefined ? both : 'none',
      end: tongue.onlyHead ?? headAt(isTurned ? start : end),
      ...endTexts(line, key),
    });
  });
  const all = { nodes, groups, edges };
  const saying = tongue.notes === undefined ? all : withNotes(all, tongue.notes === 'free');
  return { saying, names: { things: new Map([...parts, ...names]), lines: lineNames } };
}
