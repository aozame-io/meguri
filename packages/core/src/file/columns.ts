/** The columns, rows and squares of a frame in a file. A style has a word of our own for them, which diagrams.net keeps. */
import {
  soundColumns,
  soundSpan,
  soundSquares,
  type Arranged,
  type Columns,
  type Scrolls,
} from '../columns';
import { soundExports } from '../exported';
import type { Handed } from '../handover';
import { SLOTS } from '../slide';
import { readDeed } from './deeds';
import { readExported } from './exported';
import { heard, said, type Find } from './find';
import { handedIn, handedOf, readHanded } from './handover';
import { motionIn, motionOf, readMotion } from './motions';
import { readOrdering } from './orderings';
import { readRepeat, repeatIn, repeatOf } from './repeats';
import { readAnchors, readSizing, readStack } from './stacks';
import { readTilt, tiltIn, tiltOf } from './tilts';
import { flag, list, modeId, modeIn, number, oneOf, partsOf, type Read } from './values';

const COLUMNS = 'meguriColumns';
const ROWS = 'meguriRows';
const SQUARES = 'meguriSquares';
const CLIPS = 'meguriClip';
const MASKS = 'meguriMask';
const STAYS = 'meguriStays';
const STARTS = 'meguriStarts';
const SECTION = 'meguriSection';
const MIND = 'meguriMind';
const FLOATS = 'meguriFloats';
const SPAN = 'meguriSpan';
const MODE = 'meguriMode';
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
  const deeds = get('deeds', list(readDeed), []);
  return {
    ...readHanded(value, at),
    stack: get('stack', readStack, undefined),
    ordering: get('ordering', readOrdering, undefined),
    mind: get('mind', flag, undefined),
    sizing: get('sizing', readSizing, undefined),
    span: get('span', (count, on) => soundSpan(number(count, on)), undefined),
    floats: get('floats', flag, undefined),
    repeats: get('repeats', readRepeat, undefined),
    tilt: get('tilt', readTilt, undefined),
    mode: get('mode', modeId, undefined),
    anchors: get('anchors', readAnchors, undefined),
    columns: get('columns', readColumns, undefined),
    rows: get('rows', readColumns, undefined),
    squares: get('squares', (size, on) => soundSquares(number(size, on)), undefined),
    clips: get('clips', flag, undefined),
    masks: get('masks', flag, undefined),
    scrolls: get('scrolls', oneOf(...WAYS), undefined),
    stays: get('stays', flag, undefined),
    section: get('section', flag, undefined),
    motion: get('motion', readMotion, undefined),
    starts: get('starts', flag, undefined),
    slot: get('slot', oneOf(...SLOTS), undefined),
    ...(exports === undefined ? {} : { exports }),
    ...(deeds.length === 0 ? {} : { deeds }),
  };
};

/** How many, the gap and the margin. Anything else is left as it is. */
function sharesOf(find: Find, name: string): Columns | undefined {
  const parts = find(name)?.trim().split(/\s+/u).map(Number) ?? [];
  const [count, gap = 0, margin = 0] = parts;
  if (count === undefined || !parts.every((part) => Number.isFinite(part))) return undefined;
  return soundColumns({ count, gap, margin });
}
const sharesIn = (shares: Columns | undefined): string | undefined =>
  shares && [shares.count, shares.gap, shares.margin].join(' ');

export function columnsOf(find: Find): Pick<Arranged, 'columns' | 'rows' | 'squares'> {
  const [columns, rows] = [sharesOf(find, COLUMNS), sharesOf(find, ROWS)];
  const size = Number(find(SQUARES)?.trim() ?? '');
  return {
    ...(columns === undefined ? {} : { columns }),
    ...(rows === undefined ? {} : { rows }),
    ...(size > 0 && Number.isFinite(size) ? { squares: soundSquares(size) } : {}),
  };
}
export const columnsIn = ({
  columns,
  rows,
  squares,
}: Arranged): Record<string, string | undefined> => ({
  [COLUMNS]: sharesIn(columns),
  [ROWS]: sharesIn(rows),
  [SQUARES]: squares === undefined ? undefined : String(squares),
});

export function clipsOf(
  find: Find,
): Handed &
  Pick<
    Arranged,
    | 'clips'
    | 'floats'
    | 'masks'
    | 'mind'
    | 'mode'
    | 'motion'
    | 'repeats'
    | 'scrolls'
    | 'section'
    | 'span'
    | 'starts'
    | 'stays'
    | 'tilt'
  > {
  const way = find(SCROLLS);
  const mode = modeIn(heard(find(MODE)));
  const motion = motionOf(find);
  const span = Number(find(SPAN)?.trim() ?? '');
  const scrolls = WAYS.find((one) => one === way);
  return {
    ...handedOf(find),
    ...repeatOf(find),
    ...tiltOf(find),
    ...(find(CLIPS) === '1' ? { clips: true } : {}),
    ...(find(MASKS) === '1' ? { masks: true } : {}),
    ...(scrolls === undefined ? {} : { scrolls }),
    ...(find(MIND) === '1' ? { mind: true } : {}),
    ...(find(STAYS) === '1' ? { stays: true } : {}),
    ...(find(SECTION) === '1' ? { section: true } : {}),
    ...(find(STARTS) === '1' ? { starts: true } : {}),
    ...(mode === undefined ? {} : { mode }),
    ...(motion === undefined ? {} : { motion }),
    ...(find(FLOATS) === '1' ? { floats: true } : {}),
    ...(span > 1 && Number.isFinite(span) ? { span: soundSpan(span) } : {}),
  };
}
export const clipsIn = ({
  clips,
  masks,
  mind,
  scrolls,
  stays,
  section,
  starts,
  floats,
  mode,
  motion,
  span,
  repeats,
  tilt,
  ready,
  note,
}: Arranged): Record<string, string | undefined> => ({
  ...handedIn({ ready, note }),
  ...motionIn(motion),
  ...repeatIn(repeats),
  ...tiltIn(tilt),
  [CLIPS]: clips === true ? '1' : undefined,
  [MASKS]: masks === true ? '1' : undefined,
  [MIND]: mind === true ? '1' : undefined,
  [SCROLLS]: scrolls,
  [STAYS]: stays === true ? '1' : undefined,
  [SECTION]: section === true ? '1' : undefined,
  [STARTS]: starts === true ? '1' : undefined,
  [FLOATS]: floats === true ? '1' : undefined,
  [MODE]: said(mode),
  [SPAN]: span === undefined ? undefined : String(span),
});
