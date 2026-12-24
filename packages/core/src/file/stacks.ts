/**
 * Stacks in a file, and what the sides of a shape go by. A style has words of our own for them: diagrams.net keeps those,
 * and shows everything where it was when the file was saved.
 */
import type { Anchors, Sizing, Stack } from '../stack';
import { numberOf, oneOf, type Find } from './find';
import { number, oneOf as named, partsOf, sides, type Read } from './values';

const WAYS = ['row', 'column'] as const;
const ALIGNS = ['start', 'center', 'end'] as const;
const ALONG = [...ALIGNS, 'between'] as const;
const SIZINGS = ['content', 'fill'] as const;
const ANCHORS = ['end', 'both', 'center', 'scale'] as const;
const NO_PADDING: Stack['padding'] = { top: 0, right: 0, bottom: 0, left: 0 };

export const readStack: Read<Stack> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    way: need('way', named(...WAYS)),
    gap: get('gap', number, 0),
    padding: get('padding', sides, NO_PADDING),
    align: get('align', named(...ALIGNS), 'start'),
    along: get('along', named(...ALONG), 'start'),
  };
};
export const readSizing: Read<Sizing> = (value, at) => {
  const { get } = partsOf(value, at);
  const [width, height] = (['width', 'height'] as const).map((side) =>
    get<(typeof SIZINGS)[number] | undefined>(side, named(...SIZINGS), undefined),
  );
  return { width, height };
};

export function stackOf(find: Find): Stack | undefined {
  const way = WAYS.find((one) => one === find('meguriStack'));
  if (way === undefined) return undefined;
  const [top = 0, right = 0, bottom = 0, left = 0] = (find('meguriPadding') ?? '')
    .split(' ')
    .map((side) => numberOf(side, 0));
  return {
    way,
    gap: numberOf(find('meguriGap'), 0),
    padding: { top, right, bottom, left },
    align: oneOf(find('meguriAlign'), ALIGNS, 'start'),
    along: oneOf(find('meguriAlong'), ALONG, 'start'),
  };
}
export const stackIn = (stack: Stack | undefined): Record<string, string | undefined> => {
  if (stack === undefined) return {};
  const { top, right, bottom, left } = stack.padding;
  return {
    meguriStack: stack.way,
    meguriGap: String(stack.gap),
    meguriPadding: [top, right, bottom, left].join(' '),
    meguriAlign: stack.align,
    meguriAlong: stack.along,
  };
};

export function sizingOf(find: Find): Sizing | undefined {
  const [width, height] = [find('meguriWidth'), find('meguriHeight')].map((said) =>
    SIZINGS.find((one) => one === said),
  );
  return width === undefined && height === undefined ? undefined : { width, height };
}
export const sizingIn = (sizing: Sizing | undefined): Record<string, string | undefined> => ({
  meguriWidth: sizing?.width,
  meguriHeight: sizing?.height,
});

export const readAnchors: Read<Anchors> = (value, at) => {
  const { get } = partsOf(value, at);
  const [x, y] = (['x', 'y'] as const).map((axis) =>
    get<(typeof ANCHORS)[number] | undefined>(axis, named(...ANCHORS), undefined),
  );
  return { x, y };
};
export function anchorsOf(find: Find): Anchors | undefined {
  const [x, y] = [find('meguriAnchorX'), find('meguriAnchorY')].map((said) =>
    ANCHORS.find((one) => one === said),
  );
  return x === undefined && y === undefined ? undefined : { x, y };
}
export const anchorsIn = (anchors: Anchors | undefined): Record<string, string | undefined> => ({
  meguriAnchorX: anchors?.x,
  meguriAnchorY: anchors?.y,
});
