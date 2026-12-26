/** The columns of a frame in a file. A style has a word of our own for them, which diagrams.net keeps. */
import { soundColumns, type Arranged, type Columns, type Scrolls } from '../columns';
import { soundExports } from '../exported';
import { SLOTS } from '../slide';
import { readExported } from './exported';
import type { Find } from './find';
import { readAnchors, readSizing, readStack } from './stacks';
import { flag, list, number, oneOf, partsOf, type Read } from './values';

const COLUMNS = 'meguriColumns';
const CLIPS = 'meguriClip';
const STAYS = 'meguriStays';
const SCROLLS = 'meguriScroll';
const WAYS = ['down', 'across', 'both'] as const satisfies readonly Scrolls[];

const readColumns: Read<Columns> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return soundColumns({
    count: need('count', number),
    gap: get('gap', number, 0),
    margin: get('margin', number, 0),
  });
};
export const readArranged: Read<Arranged> = (value, at) => {
  const { get } = partsOf(value, at);
  const exports = soundExports(get('exports', list(readExported), []));
  return {
    stack: get('stack', readStack, undefined),
    sizing: get('sizing', readSizing, undefined),
    anchors: get('anchors', readAnchors, undefined),
    columns: get('columns', readColumns, undefined),
    clips: get('clips', flag, undefined),
    scrolls: get('scrolls', oneOf(...WAYS), undefined),
    stays: get('stays', flag, undefined),
    slot: get('slot', oneOf(...SLOTS), undefined),
    ...(exports === undefined ? {} : { exports }),
  };
};

/** How many, the gap and the margin. Anything else is left as it is. */
export function columnsOf(find: Find): Columns | undefined {
  const parts = find(COLUMNS)?.trim().split(/\s+/u).map(Number) ?? [];
  const [count, gap = 0, margin = 0] = parts;
  if (count === undefined || !parts.every((part) => Number.isFinite(part))) return undefined;
  return soundColumns({ count, gap, margin });
}
export const columnsIn = (columns: Columns | undefined): Record<string, string | undefined> => ({
  [COLUMNS]: columns && [columns.count, columns.gap, columns.margin].join(' '),
});

export function clipsOf(find: Find): Pick<Arranged, 'clips' | 'scrolls' | 'stays'> {
  const way = find(SCROLLS);
  const scrolls = WAYS.find((one) => one === way);
  return {
    ...(find(CLIPS) === '1' ? { clips: true } : {}),
    ...(scrolls === undefined ? {} : { scrolls }),
    ...(find(STAYS) === '1' ? { stays: true } : {}),
  };
}
export const clipsIn = ({
  clips,
  scrolls,
  stays,
}: Arranged): Record<string, string | undefined> => ({
  [CLIPS]: clips === true ? '1' : undefined,
  [SCROLLS]: scrolls,
  [STAYS]: stays === true ? '1' : undefined,
});
