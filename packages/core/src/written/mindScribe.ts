/** The text of a mind map with all that was changed on the page. */
import { NO_THING, type ThingId } from '../brands';
import { plain, type Line, type Shape, type Thing } from '../model';
import { around } from '../shapes/place';
import type { Keyed } from './keys';
import { MIND_SIGNS, PLAIN, readIdeas, type Idea } from './mindmap';
import { indentOf, newlineOf } from './pieces';
import { quoted } from './saying';
import type { Scope, Scribed } from './scribe';

/** One on the page: what it was in the text, what it says now, and the ones that come from it. */
type Node = {
  readonly id: string;
  readonly was: number | undefined;
  readonly label: string;
  readonly shape: string;
  readonly line: string | undefined;
  readonly parent: Node | undefined;
  readonly children: Node[];
};
const FORMS: Readonly<Record<string, string>> = {
  ellipse: 'circle',
  doubleEllipse: 'circle',
  cloud: 'cloud',
  hexagon: 'hexagon',
  terminator: PLAIN,
};
const formOf = ({ shape, look }: Shape): string =>
  FORMS[shape] ?? (look.rounded ? PLAIN : 'rectangle');
const labelIn = (thing: Thing): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.replaceAll(/[^\S\n]+/gu, ' ').trim())
    .join('\n')
    .trim();

/** The tree on the page. What hangs together with none of it, and a second way to the same one, have no words. */
function treeIn(
  { family, things }: Scope,
  places: ReadonlyMap<string, number>,
  ideas: readonly Idea[],
) {
  const isPart = (shape: Shape): boolean =>
    shape.placed !== undefined ||
    around(family, shape).some((one) => one.kind !== 'layer' && !isGroup(one));
  const shapes = things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && !isGroup(thing) && !isPart(thing),
  );
  const own = new Set(shapes.map(({ id }) => id));
  const endOf = (id: ThingId | undefined): ThingId | undefined => {
    const thing = family.byId.get(id ?? NO_THING);
    return thing && [thing, ...around(family, thing)].find((one) => own.has(one.id))?.id;
  };
  const lines = things.flatMap((thing) => {
    if (thing.kind !== 'line') return [];
    const [from, to] = [endOf(thing.from.thing), endOf(thing.to.thing)];
    return from === undefined || to === undefined || from === to ? [] : [{ line: thing, from, to }];
  });
  /** Whether the text says the same of the two. */
  const isKnown = ({ from, to }: { from: ThingId; to: ThingId }): boolean => {
    const [a, b] = [places.get(from), places.get(to)];
    if (a === undefined || b === undefined) return false;
    return ideas[a]?.parent === b || ideas[b]?.parent === a;
  };
  // The ways that the text knows go before a second one between the same
  const heads = new Map(shapes.map(({ id }) => [id, id]));
  const headOf = (id: ThingId): ThingId => {
    const head = heads.get(id) ?? id;
    return head === id ? id : headOf(head);
  };
  const joined = new Map(shapes.map(({ id }) => [id, [] as { id: ThingId; line: Line }[]]));
  const ends = new Set<ThingId>();
  [...lines.filter(isKnown), ...lines.filter((one) => !isKnown(one))].forEach(
    ({ line, from, to }) => {
      const [a, b] = [headOf(from), headOf(to)];
      if (a === b) return;
      heads.set(b, a);
      ends.add(to);
      joined.get(from)?.push({ id: to, line });
      joined.get(to)?.push({ id: from, line });
    },
  );
  const counts = Map.groupBy(shapes, ({ id }) => headOf(id));
  const largest = [...counts.values()].toSorted((a, b) => b.length - a.length)[0] ?? [];
  const placeOf = ({ id }: Shape): number => places.get(id) ?? Infinity;
  const first =
    largest.find((shape) => placeOf(shape) === 0) ??
    largest.find(({ id }) => !ends.has(id)) ??
    largest[0];
  if (first === undefined) return undefined;
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  /** In a map that keeps itself in order, the text goes by what is seen: down on the right, and then on the left. */
  const isLeft = ({ box }: Shape): boolean =>
    box.x + box.width / 2 < first.box.x + first.box.width / 2;
  const bySight = (a: Shape, b: Shape, isFirst: boolean): number =>
    (isFirst ? Number(isLeft(a)) - Number(isLeft(b)) : 0) ||
    a.box.y + a.box.height / 2 - b.box.y - b.box.height / 2;
  const nodeOf = (shape: Shape, parent?: Node, line?: Line): Node => {
    const node: Node = {
      id: shape.id,
      was: places.get(shape.id),
      label: labelIn(shape),
      shape: formOf(shape),
      line: line?.id,
      parent,
      children: [],
    };
    const others = (joined.get(shape.id) ?? []).flatMap((one) => {
      const next = byId.get(one.id);
      return next === undefined || one.id === parent?.id ? [] : [{ next, line: one.line }];
    });
    node.children.push(
      ...others
        .toSorted((a, b) => {
          if (first.mind === true) return bySight(a.next, b.next, shape === first);
          const [x, y] = [placeOf(a.next), placeOf(b.next)];
          return x === y ? 0 : x - y;
        })
        .map((one) => nodeOf(one.next, node, one.line)),
    );
    return node;
  };
  return nodeOf(first);
}
const isGroup = (thing: Thing): boolean => thing.kind === 'shape' && thing.shape === 'group';
const inOrder = (node: Node): Node[] => [node, ...node.children.flatMap(inOrder)];

/** Whether a text can stand without brackets, and is no other word there. */
const isPlain = (label: string): boolean =>
  /^[\p{L}\p{N}](?:[\p{L}\p{N} .,!?'/:;+*=@-]*[\p{L}\p{N}.,!?'/+*=@-])?$/u.test(label) &&
  !/^mindmap\b/u.test(label);
function wordsFor({ label, shape }: Node, was: Idea | undefined): string {
  const isSameForm = was?.shape === shape;
  if (isSameForm && was.label === label) return was.raw;
  const isBare = was === undefined ? shape === PLAIN : isSameForm && was.sign === undefined;
  if (isBare && isPlain(label)) return label;
  const [open, close] = MIND_SIGNS.find(([sign, , form]) =>
    isSameForm && was.sign !== undefined ? sign === was.sign : form === shape,
  ) ?? ['(', ')'];
  const isQuoted = was?.body.trim().startsWith('"') === true || !isPlain(label);
  const name = was?.sign === undefined ? '' : was.name;
  return `${name}${open}${isQuoted ? quoted(label) : label}${close}`;
}

type Written = { readonly text: string; readonly order: readonly Node[] };
/** The text for a tree. `isEven` puts each one as far in as all of its row. */
function writtenTree(text: string, root: Node, isEven: boolean): Written {
  const { head, ideas, rest } = readIdeas(text);
  const newline = newlineOf(text);
  const depth = (i: number): string => indentOf(ideas[i]?.gap ?? '') ?? '';
  const [base, next] = [depth(0), depth(ideas.findIndex(({ parent }) => parent === 0))];
  const step = next.startsWith(base) && next !== base ? next.slice(base.length) : '  ';
  const order = inOrder(root);
  const indents = new Map<Node, string>();
  const lines = order.map((node): string => {
    const was = ideas[node.was ?? -1];
    const { parent } = node;
    const above = parent && indents.get(parent);
    const isThere = was !== undefined && was.parent === parent?.was;
    const older = parent?.children[parent.children.indexOf(node) - 1];
    const own = was && (indentOf(was.gap) ?? '');
    const beside = above === undefined ? base : ((older && indents.get(older)) ?? above + step);
    const indent = isEven
      ? above === undefined
        ? base
        : above + step
      : isThere && own !== undefined
        ? own
        : beside;
    indents.set(node, indent);
    const gap = was?.gap.includes('\n') === true ? was.gap : `${newline}${indent}`;
    const isInHead = was?.gap.includes('\n') === false && order[0] === node;
    const start = isInHead ? was.gap : gap.replace(/[^\S\n]*$/u, indent);
    return `${start}${wordsFor(node, was)}${was?.more ?? ''}`;
  });
  return { text: `${head}${lines.join('')}${rest}`, order };
}

/** Whether a text says all of the tree. */
const isSaid = ({ text: next, order }: Written): boolean => {
  const told = readIdeas(next).ideas;
  return (
    told.length === order.length &&
    order.every(({ label, shape, parent }, i) => {
      const own = told[i];
      return (
        own?.label === label &&
        own.shape === shape &&
        own.parent === (parent && order.indexOf(parent))
      );
    })
  );
};

/** `old` is what the text tells. */
export function scribedIdeas(
  text: string,
  scope: Scope,
  old: Keyed,
  read: (text: string) => Keyed | undefined,
): Scribed | undefined {
  const { ideas } = readIdeas(text);
  const numbers = new Map(ideas.map(({ key }, i) => [key, i]));
  const byKey = new Map(
    old.things.map(({ id, told }) => [told?.key, numbers.get(old.names.things.get(id) ?? '')]),
  );
  const places = new Map(
    scope.things.flatMap(({ id, told }): [string, number][] => {
      const place = byKey.get(told?.key);
      // A second one with the same key is a copy
      byKey.delete(told?.key);
      return place === undefined ? [] : [[id, place]];
    }),
  );
  const root = treeIn(scope, places, ideas);
  if (root === undefined) return undefined;
  const written = [false, true].map((isEven) => writtenTree(text, root, isEven)).find(isSaid);
  const told = written && read(written.text);
  if (written === undefined || told === undefined) return undefined;
  const now = readIdeas(written.text).ideas.map(({ key }) => key);
  const keyOf = new Map(told.things.map(({ id, told: own }) => [id, own?.key ?? '']));
  const shapeKeys = new Map([...told.names.things].map(([id, name]) => [name, keyOf.get(id)]));
  const lineKeys = new Map([...told.names.lines].map(([id, i]) => [i, keyOf.get(id)]));
  const keys = written.order.flatMap(({ id, line }, i): (readonly [string, string])[] => {
    const [own = '', way = ''] = [shapeKeys.get(now[i] ?? ''), lineKeys.get(String(i - 1))];
    return line === undefined ? [[id, own]] : [[id, own], [line, way] as const];
  });
  return { text: written.text, keys: new Map(keys) };
}
