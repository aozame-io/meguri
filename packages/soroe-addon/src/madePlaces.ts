/** Where the screens stand once somebody has put them somewhere: there, and new ones where there is room. */
import { entryIn, listIn, type Entry } from './json';
import { entryOf } from './madeThings';

/** Where the file holds what only this editor knows, in a node and in the file. */
export const OWN = 'x-meguri';
export type Size = { readonly width: number; readonly height: number };
export type Box = Size & { readonly x: number; readonly y: number };

export const boxIn = (thing: Entry): Box | undefined => {
  const [x, y, width, height] = listIn(thing, 'box');
  return typeof x === 'number' &&
    typeof y === 'number' &&
    typeof width === 'number' &&
    typeof height === 'number'
    ? { x, y, width, height }
    : undefined;
};
export const withBox = (node: Entry, { x, y, width, height }: Box): Entry => ({
  ...node,
  [OWN]: { ...entryIn(node, OWN), box: [x, y, width, height] },
});
export const withoutBox = (node: Entry): Entry => {
  const { box: _, ...own } = entryIn(node, OWN);
  return entryOf({ ...node, [OWN]: Object.keys(own).length === 0 ? undefined : own });
};
export const isIn = ({ x, y, width, height }: Box, outer: Box): boolean => {
  const [midX, midY] = [x + width / 2, y + height / 2];
  return (
    midX >= outer.x &&
    midX <= outer.x + outer.width &&
    midY >= outer.y &&
    midY <= outer.y + outer.height
  );
};

/** Room between the screens: for the words on a line, and for the name above a screen. */
const [ASIDE, BELOW] = [240, 100];
const touches = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width + ASIDE / 2 &&
  b.x < a.x + a.width + ASIDE / 2 &&
  a.y < b.y + b.height + BELOW &&
  b.y < a.y + a.height + BELOW;
/** To the right of the screen that leads there, or below all, and then down to where nothing is. */
export function freePlace(
  source: Box | undefined,
  taken: readonly Box[],
  { width, height }: Size,
): Box {
  const bottom = Math.max(0, ...taken.map((box) => box.y + box.height + BELOW));
  const first =
    source === undefined
      ? { x: Math.min(...taken.map(({ x }) => x)), y: bottom, width, height }
      : { x: source.x + source.width + ASIDE, y: source.y, width, height };
  const downs = [first.y, ...taken.map((box) => box.y + box.height + BELOW)]
    .filter((y) => y >= first.y)
    .toSorted((a, b) => a - b);
  const y = downs.find((down) => !taken.some((box) => touches({ ...first, y: down }, box)));
  return { ...first, y: y ?? first.y };
}
