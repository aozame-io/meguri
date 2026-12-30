/** Double lines and broad arrows, in the style of a cell and in the form of our own. */
import type { Body } from '../body';
import { NO_ARROW, type Arrow, type Line } from '../model';
import { flag, numberOf, type Find } from './find';
import { NAME } from './style';
import { number, oneOf, partsOf, type Read } from './values';

const SHAPES = {
  double: 'link',
  arrow: 'flexArrow',
  pipe: 'pipe',
  taper: 'taperedArrow',
  wire: 'wire',
  lined: 'filledEdge',
  bolt: 'mxgraph.networks.comm_link_edge',
  zigzag: 'mxgraph.lean_mapping.electronic_info_flow_edge',
} as const;
const [SHAFT, HEAD, GAP] = [10, 20, 4];
const [WIDE, NARROW] = [12, 2];

/** The broad arrow of older files, always straight and with a head at its end. */
const OLD_ARROW = 'arrow';
const HAND_CARRIED = 'mxgraph.lean_mapping.manual_info_flow_edge';
const arrowOf = (find: Find, side: 'start' | 'end'): Arrow => ({
  head: find(`${side}Arrow`) ?? (side === 'end' ? 'classic' : NO_ARROW.head),
  size: Math.min(200, Math.max(0, numberOf(find(`${side}Size`), 6))),
  filled: flag(find(`${side}Fill`), true),
});
/** The heads of a line. Those two kinds have theirs whatever their style says. */
export function headsOf(find: Find): Pick<Line, 'start' | 'end'> {
  const shape = find('shape') ?? find(NAME);
  if (shape !== OLD_ARROW && shape !== HAND_CARRIED)
    return { start: arrowOf(find, 'start'), end: arrowOf(find, 'end') };
  const size = shape === OLD_ARROW ? 10 : 9;
  return { start: NO_ARROW, end: { head: 'block', size, filled: true } };
}

export function bodyOf(find: Find): Body | undefined {
  const shape = find('shape') ?? find(NAME);
  const long = (name: string, usual: number): number =>
    Math.min(1000, Math.max(0, numberOf(find(name), usual)));
  if (shape === SHAPES.double) return { as: 'double', width: long('width', GAP) };
  if (shape === SHAPES.pipe) return { as: 'pipe', width: long('width', GAP) };
  if (shape === SHAPES.wire) return { as: 'wire' };
  if (shape === SHAPES.lined) return { as: 'lined' };
  if (shape === SHAPES.taper)
    return { as: 'taper', start: long('startWidth', WIDE), end: long('endWidth', NARROW) };
  if (shape === SHAPES.bolt) return { as: 'bolt' };
  if (shape === SHAPES.zigzag) return { as: 'zigzag' };
  if (shape === OLD_ARROW) return { as: 'arrow', width: SHAFT, start: HEAD, end: HEAD };
  if (shape !== SHAPES.arrow) return undefined;
  const width = long('width', SHAFT);
  const [start, end] = [long('startWidth', HEAD), long('endWidth', HEAD)];
  return { as: 'arrow', width, start, end };
}
export function bodyIn(body: Body | undefined): Record<string, string | undefined> {
  if (body === undefined) return {};
  const heads =
    'start' in body ? { startWidth: String(body.start), endWidth: String(body.end) } : {};
  const width = 'width' in body ? { width: String(body.width) } : {};
  return { shape: SHAPES[body.as], ...width, ...heads };
}
export const readBody: Read<Body> = (value, at) => {
  const { need } = partsOf(value, at);
  const as = need(
    'as',
    oneOf('double', 'arrow', 'taper', 'pipe', 'wire', 'lined', 'bolt', 'zigzag'),
  );
  if (as === 'wire' || as === 'lined' || as === 'bolt' || as === 'zigzag') return { as };
  if (as === 'taper') return { as, start: need('start', number), end: need('end', number) };
  const width = need('width', number);
  return as === 'arrow'
    ? { as, width, start: need('start', number), end: need('end', number) }
    : { as, width };
};
