/**
 * What a `*.flow.json` file shows: a shape for each of its `nodes` and a line for each of its `edges`, in places found
 * for them. The form is that of @zigbang/storybook-addon-story-flow and of the flow pages of Soroe. What such a file has
 * no place for is kept beside, under `x-meguri` (`flowRead.ts` and `flowWrite.ts`).
 */
import { NO_THING, PageId, ThingId, sure } from '../brands';
import type { Box } from '../canvas/geometry';
import { flowRight } from '../layout/layered';
import {
  endAt,
  newLayer,
  richOf,
  type Datum,
  type Layer,
  type Line,
  type Page,
  type Shape,
} from '../model';
import { newLine, newShape } from './fresh';
import {
  entry,
  list,
  number,
  partsOf,
  string,
  thingId,
  wrong,
  type Entry,
  type Read,
} from './values';

type Size = Pick<Box, 'width' | 'height'>;
/** The window of a screen, unless the file says another: a phone. */
const PHONE: Size = { width: 390, height: 720 };
const DECISION: Size = { width: 200, height: 110 };
/** The form of a branch that shows no screen. */
export const BRANCH = 'rhombus';
/** The data of a shape that the file has a place of its own for. */
export const [SCREEN, SCENARIOS, REASON] = ['screen', 'scenarios', 'noStoryReason'] as const;
export const NATIVE: ReadonlySet<string> = new Set([SCREEN, SCENARIOS, REASON]);

/** For the name of a screen, above it. */
const HEAD = 40;

const size: Read<Size> = (value, at) => {
  const { need } = partsOf(value, at);
  const [width, height] = [need('width', number), need('height', number)];
  if (width <= 0 || height <= 0) throw wrong(at, 'a width and a height in pixels');
  return { width, height };
};
const sizeIn = (file: Entry, at = ''): Size | undefined =>
  partsOf(file, at).get<Size | undefined>('x-screen', size, undefined);
/** How large a screen without a size of its own is. */
export const usualSize = (file: Entry): Size => sizeIn(file) ?? PHONE;

export const said = (names: readonly string[]): string => names.join(', ');
const dataOf = (data: Entry, at: string, line = false): Datum[] => {
  const { get } = partsOf(data, at);
  const [story] = line ? [] : get('stories', list(entry), []);
  const found: [string, string][] = [
    [SCREEN, story === undefined ? '' : partsOf(story, `${at}.stories[0]`).need('id', string)],
    [SCENARIOS, said(get('scenarios', list(string), []))],
    [REASON, line ? '' : get('noStoryReason', string, '')],
  ];
  return found.flatMap(([name, value]) => (value === '' ? [] : [{ name, value }]));
};
const withData = <T extends Shape | Line>(thing: T, data: Datum[]): T =>
  data.length === 0 ? thing : { ...thing, data };

function shapeOf(
  node: Entry,
  at: string,
  { layer, usual }: { layer: ThingId; usual: Size },
): Shape {
  const { need } = partsOf(node, at);
  const data = need('data', entry);
  const place = `${at}.data`;
  const isBranch = data['kind'] === 'decision';
  const box = { x: 0, y: 0, ...(isBranch ? DECISION : (sizeIn(data, place) ?? usual)) };
  const shape = newShape(isBranch ? BRANCH : 'rectangle', layer, box);
  const text = richOf(partsOf(data, place).need('label', string));
  const textLook = isBranch
    ? { ...shape.textLook, size: 16 }
    : {
        ...shape.textLook,
        size: 20,
        bold: true,
        valign: 'bottom' as const,
        beside: { x: 0, y: -1 },
      };
  return withData({ ...shape, id: need('id', thingId), text, textLook }, dataOf(data, place));
}

/** Room for the longest text beside a line. */
const between = (lines: readonly Line[]): number =>
  60 + Math.min(300, Math.max(40, ...lines.map(({ text }) => 9 * (text[0]?.text.length ?? 0))));

/** From the left to the right, by the lines between them. */
function laid(shapes: readonly Shape[], lines: readonly Line[]): Shape[] {
  const numbers = new Map(shapes.map(({ id }, i) => [id, i]));
  const edges = lines.flatMap(({ from, to }): [number, number][] => {
    const [a, b] = [numbers.get(from.thing ?? NO_THING), numbers.get(to.thing ?? NO_THING)];
    return a === undefined || b === undefined ? [] : [[a, b]];
  });
  const nodes = shapes.map(({ box }) => ({ width: box.width, height: box.height + 2 * HEAD }));
  const places = flowRight({ nodes, edges, between: between(lines) });
  return shapes.map((shape, i) => {
    const { width, height } = shape.box;
    const { x, y } = places[i] ?? { x: 0, y: 0 };
    return {
      ...shape,
      box: { x: Math.round(x - width / 2), y: Math.round(y - height / 2), width, height },
    };
  });
}

export type FlowThings = {
  readonly layer: Layer;
  /** In the order of `nodes`, and of `edges`. */
  readonly shapes: readonly Shape[];
  readonly lines: readonly Line[];
  readonly name: string;
};

/** Throws a `DiagramError` that says where the file is wrong. */
export function flowThings(file: Entry): FlowThings {
  const { need, get } = partsOf(file, '');
  const nodes = need('nodes', list(entry));
  const edges = get('edges', list(entry), []);
  const taken = new Set<ThingId>();
  /** A node and an edge may have the same id, and two things of a drawing may not. */
  const free = (id: ThingId): ThingId => {
    let name = id;
    // oxlint-disable-next-line no-restricted-syntax -- goes on until a name is free
    while (taken.has(name)) name = sure(ThingId, `${name}~`);
    taken.add(name);
    return name;
  };
  const usual = usualSize(file);
  nodes.forEach((node, i) => {
    const id = partsOf(node, `nodes[${String(i)}]`).need('id', thingId);
    if (id === '' || taken.has(id)) throw wrong(`nodes[${String(i)}].id`, 'an id of its own');
    taken.add(id);
  });
  const known = new Set(taken);
  const layer = newLayer(free(sure(ThingId, 'layer')));
  const shapes = nodes.map((node, i) =>
    shapeOf(node, `nodes[${String(i)}]`, { layer: layer.id, usual }),
  );
  const lines = edges.map((edge, i) => {
    const at = `edges[${String(i)}]`;
    const parts = partsOf(edge, at);
    const [from, to] = (['source', 'target'] as const).map((end) => {
      const id = parts.need(end, thingId);
      if (!known.has(id)) throw wrong(`${at}.${end}`, 'the id of a node');
      return id;
    });
    const line = newLine(layer.id, endAt(from ?? NO_THING), endAt(to ?? NO_THING), 'around');
    const text = richOf(parts.get('label', string, ''));
    const data = dataOf(parts.get('data', entry, {}), `${at}.data`, true);
    // There and back run on each other, so each says its text on its own side, nearer to where it begins
    const isBack = edges.some(({ source, target }) => source === to && target === from);
    const textAt = isBack ? { x: -0.3, y: 14 } : { x: 0, y: 0 };
    const textLook = { ...line.textLook, size: 16 };
    return withData({ ...line, id: free(parts.need('id', thingId)), text, textAt, textLook }, data);
  });
  return {
    layer,
    shapes: laid(shapes, lines),
    lines,
    name: get('title', string, '') || get('epic', string, '') || 'Flow',
  };
}

/** The page that a file shows which has nothing under `x-meguri`. */
export const flowPage = ({ layer, shapes, lines, name }: FlowThings): Page => ({
  id: sure(PageId, 'flow'),
  name,
  things: [layer, ...shapes, ...lines],
  grid: true,
  gridSize: 10,
  background: undefined,
  kept: undefined,
});
