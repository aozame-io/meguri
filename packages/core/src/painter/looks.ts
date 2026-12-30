/** How a part of a drawing looks: what it says itself, and what it has from the one it lies in. */
import type { Mark } from '../canvas/marks';

/** What a part has from the one it lies in, unless it says it itself. */
export const HEIRED = {
  fill: 'black',
  stroke: 'none',
  'fill-opacity': '1',
  'stroke-opacity': '1',
  'fill-rule': 'nonzero',
  'clip-rule': 'nonzero',
  'stroke-width': '1',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'font-family': 'sans-serif',
  'font-size': '16',
  'font-weight': 'normal',
  'font-style': 'normal',
  'letter-spacing': '0',
  'text-anchor': 'start',
};
export type Look = Readonly<Record<keyof typeof HEIRED, string>>;
const isHeired = (name: string): name is keyof Look => name in HEIRED;

/** What says nothing of the look, or is read by the part that has it. */
const KNOWN = new Set(
  (
    'transform opacity clip-path filter id d x y width height rx ry cx cy r x1 y1 x2 y2 points href preserveAspectRatio pathLength dy ' +
    'text-decoration xml:space pointer-events role aria-label data-thing data-flow data-tiles style text-rendering'
  ).split(' '),
);

/** Something that is not known here, so that the drawing has to be drawn by the browser. */
export class NotDrawnError extends Error {
  override readonly name = 'NotDrawnError';
}

export const markIn = (children: Mark['children']): Mark[] =>
  children.filter((child) => typeof child !== 'string');

export function lookOf(of: Mark, around: Look): Look {
  const own: [string, string][] = [];
  // oxlint-disable-next-line no-restricted-syntax -- runs for each part of a drawing, of which there may be a hundred thousand
  for (const [name, value] of Object.entries(of.attrs)) {
    if (value === undefined) continue;
    if (isHeired(name)) own.push([name, String(value)]);
    else if (!KNOWN.has(name)) throw new NotDrawnError(`the attribute ${name}`);
  }
  return own.length === 0 ? around : { ...around, ...Object.fromEntries(own) };
}

/** The matrix of a filter that does nothing but change colors. */
export function toneIn(filter: Mark | undefined): number[] | undefined {
  const [first, ...others] = markIn(filter?.children ?? []);
  return first?.tag === 'feColorMatrix' && others.length === 0
    ? String(first.attrs['values']).split(' ').map(Number)
    : undefined;
}
