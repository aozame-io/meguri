/**
 * Writes a drawing as a `*.flow.json` file. The screens, the branches and the moves go where every reader of such files
 * looks for them. What there is no place for goes under `x-meguri`, and only where it differs from how the file is shown
 * without it. So a file that was only read stays as it was, and nothing that was drawn is lost.
 */
import { NO_THING } from '../brands';
import { sameBox } from '../canvas/geometry';
import { plain, type Diagram, type Line, type Page, type Shape, type Thing } from '../model';
import { nodesAmong, nodeUnder } from './flowNodes';
import { OWN } from './flowRead';
import {
  BRANCH,
  flowPage,
  flowThings,
  NATIVE,
  REASON,
  said,
  SCENARIOS,
  SCREEN,
  usualSize,
  type FlowThings,
} from './flowThings';
import { VERSION } from './ownForm';
import { pageValue, thingValue } from './ownWrite';
import { entry, list, partsOf, type Entry } from './values';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** An object with these parts changed; one that is `undefined` is not in it. */
const changed = (from: Entry, to: Entry): Entry =>
  Object.fromEntries(Object.entries({ ...from, ...to }).filter(([, value]) => value !== undefined));
const isEmpty = (value: Entry): boolean => Object.keys(value).length === 0;
const listIn = (from: Entry, name: string): Entry[] => partsOf(from, '').get(name, list(entry), []);
const dataIn = (from: Entry): Entry => partsOf(from, '').get('data', entry, {});
const known = (thing: Thing, name: string): string | undefined => {
  const value = thing.data?.find((datum) => datum.name === name)?.value;
  return value === '' ? undefined : value;
};

/** The stories with the one that is shown first. */
function storiesFor(before: Entry, shown: string | undefined): Entry[] | undefined {
  const stories = listIn(before, 'stories');
  if (shown === undefined) return undefined;
  if (stories[0]?.['id'] === shown) return stories;
  const other = stories.find(({ id }) => id === shown);
  return other === undefined
    ? [{ id: shown }, ...stories.slice(1)]
    : [other, ...stories.filter((story) => story !== other)];
}
function scenariosFor(before: Entry, thing: Thing): unknown {
  const now = known(thing, SCENARIOS) ?? '';
  const names = before[SCENARIOS];
  if (Array.isArray(names) && said(names) === now) return names;
  return now === '' ? undefined : now.split(/\s*,\s*/u).filter((name) => name !== '');
}

function nodeFor(before: Entry, shape: Shape, file: Entry): Entry {
  const data = dataIn(before);
  const isBranch = shape.shape === BRANCH;
  const { width, height } = shape.box;
  const usual = usualSize(file);
  const isUsual = isBranch || (width === usual.width && height === usual.height);
  const own = partsOf(data, '').get('x-screen', entry, {});
  const kind = isBranch ? 'decision' : data['kind'] === 'decision' ? undefined : data['kind'];
  return changed(before, {
    id: shape.id,
    data: changed(data, {
      // Every reader needs a name
      label: plain(shape.text) || shape.id,
      kind,
      stories: storiesFor(data, known(shape, SCREEN)),
      [REASON]: known(shape, REASON),
      [SCENARIOS]: scenariosFor(data, shape),
      'x-screen':
        isUsual && isEmpty(own)
          ? undefined
          : isBranch || width <= 0 || height <= 0
            ? data['x-screen']
            : changed(own, { width, height }),
    }),
    [OWN]: undefined,
  });
}
function edgeFor(before: Entry, line: Line, nodes: ReadonlyMap<string, string>): Entry {
  const data = dataIn(before);
  const next = changed(data, { [SCENARIOS]: scenariosFor(data, line) });
  const label = plain(line.text);
  return changed(before, {
    id: before['id'] ?? line.id,
    source: nodes.get(line.from.thing ?? ''),
    target: nodes.get(line.to.thing ?? ''),
    label: label === '' ? undefined : label,
    data: isEmpty(next) ? before['data'] : next,
    [OWN]: undefined,
  });
}

/** What the thing has that the file does not show by itself. */
function beside(thing: Shape | Line, usual: Shape | Line | undefined, hasPlace: boolean): Entry {
  const now = entry(thingValue(thing), '');
  const shown = usual === undefined ? {} : entry(thingValue(usual), '');
  const others = (thing.data ?? []).filter(({ name }) => !NATIVE.has(name));
  const parts = Object.keys({ ...shown, ...now }).filter(
    (name) =>
      !['id', 'data', 'from', 'to'].includes(name) &&
      (name === 'box' ? hasPlace : !same(now[name], shown[name])),
  );
  const ends = (['from', 'to'] as const).filter((name) => !same(now[name], shown[name]));
  return Object.fromEntries<unknown>([
    ...[...parts, ...ends].map((name): [string, unknown] => [name, now[name] ?? null]),
    ...(others.length === 0
      ? []
      : [['data', others.map(({ name, value }) => [name, value])] as const]),
  ]);
}

/** Which of the things on the page are screens and branches, and which are moves between them. */
function sorted(page: Page, before: FlowThings | undefined) {
  const layers = new Set(page.things.flatMap(({ kind, id }) => (kind === 'layer' ? [id] : [])));
  const was = new Set([...(before?.shapes ?? []), ...(before?.lines ?? [])].map(({ id }) => id));
  const isFree = ({ id, parent }: Thing): boolean => was.has(id) || layers.has(parent ?? NO_THING);
  const free = page.things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && isFree(thing),
  );
  const shapes = nodesAmong(
    free.filter(
      ({ id, shape, container, image }) =>
        was.has(id) ||
        ((shape === 'rectangle' || shape === BRANCH) && !container && image === undefined),
    ),
    (shape) => was.has(shape.id) || known(shape, SCREEN) !== undefined,
  );
  const ids = new Set(shapes.map(({ id }) => id));
  /** For each shape the screen that it is, or stands on. */
  const nodes = new Map(
    free.flatMap((shape): [string, string][] => {
      const node = ids.has(shape.id) ? shape : nodeUnder(shape, shapes);
      return node === undefined ? [] : [[shape.id, node.id]];
    }),
  );
  const isMove = ({ from, to }: Line): boolean => {
    const [a, b] = [nodes.get(from.thing ?? ''), nodes.get(to.thing ?? '')];
    return a !== undefined && b !== undefined && (a !== b || from.thing === to.thing);
  };
  const lines = page.things.filter(
    (thing): thing is Line => thing.kind === 'line' && isFree(thing) && isMove(thing),
  );
  return { shapes, lines, nodes };
}

/** What the file cannot show at all: other shapes, other layers, other pages, and how the page looks. */
function besideFile(diagram: Diagram, page: Page, usual: FlowThings): Entry {
  const shown = new Set([...usual.shapes, ...usual.lines].map(({ id }) => id));
  const extra = page.things.filter(
    (thing) => !shown.has(thing.id) && !same(thingValue(thing), thingValue(usual.layer)),
  );
  const empty = entry(pageValue({ ...flowPage(usual), things: [] }), '');
  const now = entry(pageValue({ ...page, things: extra }), '');
  const parts = Object.entries(now).filter(
    ([name, value]) => name !== 'id' && !same(value, empty[name]),
  );
  return changed(
    {},
    {
      page: parts.length === 0 ? undefined : Object.fromEntries(parts),
      order: extra.length === 0 ? undefined : page.things.map(({ id }) => id),
      pages: diagram.pages.length < 2 ? undefined : diagram.pages.slice(1).map(pageValue),
    },
  );
}

const WIDE = 100;
const inLine = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map((one: unknown) => inLine(one)).join(', ')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const parts = Object.entries(value).map(
    ([name, one]: [string, unknown]) => `${JSON.stringify(name)}: ${inLine(one)}`,
  );
  return parts.length === 0 ? '{}' : `{ ${parts.join(', ')} }`;
};
const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;
/** A list of several objects reads as a table, a line for each. That is how the usual formatters write it too. */
const isTable = (value: unknown): boolean =>
  Array.isArray(value)
    ? (value.length > 1 && value.every((one) => isObject(one) && Object.keys(one).length > 1)) ||
      value.some(isTable)
    : isObject(value) && Object.values(value).some(isTable);
/** JSON with a line for each part, but on one line what has room there. */
function printed(value: unknown, indent = '', before = 0): string {
  const short = inLine(value);
  const isShort = indent.length + before + short.length <= WIDE && indent !== '' && !isTable(value);
  if (isShort || !isObject(value)) return short;
  const inside = `${indent}  `;
  if (Array.isArray(value)) {
    const all = value.map((one: unknown) => inside + printed(one, inside));
    return all.length === 0 ? '[]' : `[\n${all.join(',\n')}\n${indent}]`;
  }
  const all = Object.entries(value).map(([name, one]: [string, unknown]) => {
    const key = `${JSON.stringify(name)}: `;
    return inside + key + printed(one, inside, key.length);
  });
  return `{\n${all.join(',\n')}\n${indent}}`;
}

export function writeFlow(diagram: Diagram): string {
  const [page] = diagram.pages;
  if (page === undefined) throw new TypeError('a drawing without a page');
  const file: Entry = diagram.flow ?? { epic: page.name, nodes: [], edges: [] };
  const before = flowThings(file);
  const { shapes, lines, nodes: nodeOf } = sorted(page, before);
  const find = (name: 'nodes' | 'edges', all: readonly Thing[], { id }: Thing): Entry =>
    listIn(file, name)[all.findIndex((thing) => thing.id === id)] ?? {};
  const next = changed(file, {
    nodes: shapes.map((shape) => nodeFor(find('nodes', before.shapes, shape), shape, file)),
    edges: lines.map((line) => edgeFor(find('edges', before.lines, line), line, nodeOf)),
    [OWN]: undefined,
  });
  const usual = flowThings(next);
  // All of them or none: beside one that was moved, the others may not go elsewhere when the file changes
  const hasPlace = shapes.some((shape, i) => {
    const box = usual.shapes[i]?.box;
    return box === undefined || !sameBox(shape.box, box);
  });
  const withOwn = (one: Entry, own: Entry): Entry => (isEmpty(own) ? one : { ...one, [OWN]: own });
  const nodes = listIn(next, 'nodes').map((node, i) => {
    const shape = shapes[i];
    return shape === undefined ? node : withOwn(node, beside(shape, usual.shapes[i], hasPlace));
  });
  const edges = listIn(next, 'edges').map((edge, i) => {
    const line = lines[i];
    return line === undefined ? edge : withOwn(edge, beside(line, usual.lines[i], false));
  });
  const own = besideFile(diagram, page, usual);
  const isPlain = isEmpty(own) && ![...nodes, ...edges].some((one) => OWN in one);
  return `${printed(
    changed(next, { nodes, edges, [OWN]: isPlain ? undefined : { version: VERSION, ...own } }),
  )}\n`;
}
