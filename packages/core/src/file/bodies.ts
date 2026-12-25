/** Double lines and broad arrows, in the style of a cell and in the form of our own. */
import type { Body } from '../body';
import { numberOf, type Find } from './find';
import { NAME } from './style';
import { number, oneOf, partsOf, type Read } from './values';

const SHAPES = { double: 'link', arrow: 'flexArrow' } as const;
const [SHAFT, HEAD, GAP] = [10, 20, 4];

export function bodyOf(find: Find): Body | undefined {
  const shape = find('shape') ?? find(NAME);
  const long = (name: string, usual: number): number =>
    Math.min(1000, Math.max(0, numberOf(find(name), usual)));
  if (shape === SHAPES.double) return { as: 'double', width: long('width', GAP) };
  if (shape !== SHAPES.arrow) return undefined;
  const width = long('width', SHAFT);
  const [start, end] = [long('startWidth', HEAD), long('endWidth', HEAD)];
  return { as: 'arrow', width, start, end };
}
export function bodyIn(body: Body | undefined): Record<string, string | undefined> {
  if (body === undefined) return {};
  const heads =
    body.as === 'arrow' ? { startWidth: String(body.start), endWidth: String(body.end) } : {};
  return { shape: SHAPES[body.as], width: String(body.width), ...heads };
}
export const readBody: Read<Body> = (value, at) => {
  const { need } = partsOf(value, at);
  const [as, width] = [need('as', oneOf('double', 'arrow')), need('width', number)];
  return as === 'double'
    ? { as, width }
    : { as, width, start: need('start', number), end: need('end', number) };
};
