/**
 * Stacks in a file, and what the sides of a shape go by. A style has words of our own for them: diagrams.net keeps those,
 * and shows everything where it was when the file was saved.
 */
import { soundSpan } from '../columns';
import type { Anchors, Sizing, Stack } from '../stack';
import { numberOf, oneOf, type Find } from './find';
import { flag, number, oneOf as named, partsOf, sides, type Read } from './values';

const WAYS = ['row', 'column'] as const;
const ALONG = ['start', 'center', 'end', 'between'] as const;
const ALIGNS = ['start', 'center', 'end', 'baseline'] as const;
const SIZINGS = ['content', 'fill'] as const;
const ANCHORS = ['end', 'both', 'center', 'scale'] as const;
const LIMITS = [
  ['leastWidth', 'meguriLeastWidth'],
  ['mostWidth', 'meguriMostWidth'],
  ['leastHeight', 'meguriLeastHeight'],
  ['mostHeight', 'meguriMostHeight'],
] as const;
const NO_PADDING: Stack['padding'] = { top: 0, right: 0, bottom: 0, left: 0 };

export const readStack: Read<Stack> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    way: need('way', named(...WAYS)),
    gap: get('gap', number, 0),
    wraps: get<boolean | undefined>('wraps', flag, undefined),
    columns: get<number | undefined>(
      'columns',
      (count, on) => soundSpan(number(count, on)),
      undefined,
    ),
    lineGap: get<number | undefined>('lineGap', number, undefined),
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
  const limits = LIMITS.map(
    ([name]) => [name, get<number | undefined>(name, number, undefined)] as const,
  );
  return { width, height, ...Object.fromEntries<number | undefined>(limits) };
};

export function stackOf(find: Find): Stack | undefined {
  const way = WAYS.find((one) => one === find('meguriStack'));
  if (way === undefined) return undefined;
  const lineGap = find('meguriLineGap');
  const columns = numberOf(find('meguriStackColumns'), 0);
  const [top = 0, right = 0, bottom = 0, left = 0] = (find('meguriPadding') ?? '')
    .split(' ')
    .map((side) => numberOf(side, 0));
  return {
    way,
    gap: numberOf(find('meguriGap'), 0),
    ...(find('meguriWraps') === '1' ? { wraps: true } : {}),
    ...(columns >= 1 ? { columns: soundSpan(columns) } : {}),
    ...(lineGap === undefined ? {} : { lineGap: numberOf(lineGap, 0) }),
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
    meguriWraps: stack.wraps === true ? '1' : undefined,
    meguriStackColumns: stack.columns === undefined ? undefined : String(stack.columns),
    meguriLineGap: stack.lineGap === undefined ? undefined : String(stack.lineGap),
    meguriPadding: [top, right, bottom, left].join(' '),
    meguriAlign: stack.align,
    meguriAlong: stack.along,
  };
};

/**
 * `autosize` is a word of diagrams.net: such a shape is as large as its text, and one whose text wraps only as high.
 * Our own words stand beside it, and say where it is otherwise.
 */
export function sizingOf(find: Find, fitsText: boolean, wraps: boolean): Sizing | undefined {
  const isAuto = fitsText && find('autosize') === '1';
  const by = (name: string, standard: Sizing['width']): Sizing['width'] => {
    const said = find(name);
    return said === undefined ? standard : SIZINGS.find((one) => one === said);
  };
  const width = by('meguriWidth', isAuto && !wraps ? 'content' : undefined);
  const height = by('meguriHeight', isAuto ? 'content' : undefined);
  if (width === undefined && height === undefined) return undefined;
  const limits = LIMITS.flatMap(([name, word]) => {
    const said = find(word);
    return said === undefined ? [] : [[name, numberOf(said, 0)] as const];
  });
  return { width, height, ...Object.fromEntries(limits) };
}
export const sizingIn = (
  sizing: Sizing | undefined,
  fitsText: boolean,
): Record<string, string | undefined> => {
  const isAuto = fitsText && (sizing?.width === 'content' || sizing?.height === 'content');
  return {
    autosize: isAuto ? '1' : undefined,
    meguriWidth: sizing?.width ?? (isAuto ? 'fixed' : undefined),
    meguriHeight: sizing?.height ?? (isAuto ? 'fixed' : undefined),
    ...Object.fromEntries(
      LIMITS.map(([name, word]) => {
        const limit = sizing?.[name];
        return [word, limit === undefined ? undefined : String(limit)];
      }),
    ),
  };
};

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
