/** Double lines and broad arrows, in the style of a cell and in the form of our own. */
import type { Body } from '../body';
import { numberOf, type Find } from './find';
import { NAME } from './style';
import { number, oneOf, partsOf, type Read } from './values';

const SHAPES = {
  double: 'link',
  arrow: 'flexArrow',
  pipe: 'pipe',
  taper: 'taperedArrow',
  wire: 'wire',
  lined: 'filledEdge',
} as const;
const [SHAFT, HEAD, GAP] = [10, 20, 4];
const [WIDE, NARROW] = [12, 2];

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
  const as = need('as', oneOf('double', 'arrow', 'taper', 'pipe', 'wire', 'lined'));
  if (as === 'wire' || as === 'lined') return { as };
  if (as === 'taper') return { as, start: need('start', number), end: need('end', number) };
  const width = need('width', number);
  return as === 'arrow'
    ? { as, width, start: need('start', number), end: need('end', number) }
    : { as, width };
};
