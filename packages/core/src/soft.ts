/**
 * Soft colors for what nobody gave a color yet, by what it stands for. The form says that as well, and the outlines stand
 * out by 3 to 1 from the paper, white or dark, so nothing is lost where the colors are not seen.
 */
import { Color, sure } from './brands';
import type { Look } from './look';
import type { Shape, Thing } from './model';

type Pair = { readonly fill: Color; readonly stroke: Color };
const [WHITE, BLACK] = [sure(Color, '#ffffff'), sure(Color, '#000000')];
const pair = (fill: `#${string}`, stroke: `#${string}`): Pair => ({
  fill: sure(Color, fill),
  stroke: sure(Color, stroke),
});
const SOFT = {
  step: pair('#eef0fe', '#6669c9'),
  choice: pair('#fef6e0', '#a06d1c'),
  store: pair('#e7f6ee', '#3d8a63'),
  /** Around others, so it stays behind them. */
  holder: pair('#f7f8fb', '#75808f'),
} as const;
const LINE = sure(Color, '#5f6b7d');
const PAIRS = Object.values(SOFT);
const STORES: ReadonlySet<string> = new Set(['cylinder', 'dataStorage', 'internalStorage']);
/** What has no fill and no outline that is meant to be seen, or colors that belong to it. */
const BARE: ReadonlySet<string> = new Set(['text', 'group', 'image']);

const isPlainShape = ({ shape, look, styled, chart }: Shape): boolean =>
  !BARE.has(shape) &&
  chart === undefined &&
  look.stroke === BLACK &&
  (look.fill === WHITE || (look.fill === undefined && shape === 'line')) &&
  styled?.fill === undefined &&
  styled?.stroke === undefined;

/** Whether nobody has chosen a color for it: black on white. */
const isPlain = (thing: Thing): boolean => {
  if (thing.kind === 'shape') return isPlainShape(thing);
  return thing.kind === 'line' && thing.look.stroke === BLACK && thing.styled?.stroke === undefined;
};
export const isSoft = (thing: Thing): boolean => {
  if (thing.kind === 'layer') return false;
  const { fill, stroke } = thing.look;
  if (thing.kind === 'line') return stroke === LINE;
  return PAIRS.some(
    (one) => one.stroke === stroke && (fill === one.fill || thing.shape === 'line'),
  );
};

/** The same look in black and white, when it is a soft one. */
export const plainLook = (thing: Exclude<Thing, { kind: 'layer' }>): Look => {
  const { look } = thing;
  if (!isSoft(thing)) return look;
  return { ...look, stroke: BLACK, ...(look.fill === undefined ? {} : { fill: WHITE }) };
};
export const inPlain = (thing: Thing): Thing =>
  isSoft(thing) && thing.kind !== 'layer' ? { ...thing, look: plainLook(thing) } : thing;

/** With soft colors where nobody chose any. A title with rows below it is a thing of its own, and one around others is not. */
export function inSoft(things: readonly Thing[]): Thing[] {
  const withRows = new Set(
    things.flatMap((one) =>
      one.kind === 'shape' && one.shape === 'text' ? [one.parent ?? ''] : [],
    ),
  );
  const pairFor = ({ id, shape, container }: Shape): Pair => {
    if (shape === 'rhombus') return SOFT.choice;
    if (STORES.has(shape)) return SOFT.store;
    return (container || shape === 'swimlane') && !withRows.has(id) ? SOFT.holder : SOFT.step;
  };
  return things.map((thing): Thing => {
    if (!isPlain(thing) || thing.kind === 'layer') return thing;
    if (thing.kind === 'line') return { ...thing, look: { ...thing.look, stroke: LINE } };
    const { fill, stroke } = pairFor(thing);
    const filled = thing.look.fill === undefined ? {} : { fill };
    return { ...thing, look: { ...thing.look, ...filled, stroke } };
  });
}

/** What `change` makes of it, in the soft colors of what it stands for then, where it had soft ones before. */
export function changedSoftly(shape: Shape, change: (shape: Shape) => Shape): Shape {
  if (!isSoft(shape)) return change(shape);
  const next = change({ ...shape, look: plainLook(shape) });
  const [soft] = inSoft([next]);
  return soft?.kind === 'shape' ? soft : next;
}

/** Screens and what has no color by itself say nothing about the colors of a drawing. */
const saysNothing = (thing: Thing): boolean =>
  thing.kind === 'layer' ||
  (thing.kind === 'shape' &&
    (BARE.has(thing.shape) || (thing.container && thing.look.fill === WHITE && !isPlain(thing))));
/** Whether some have colors of their own that go together, as in a template. Those in a text are only on what it names. */
export const isPalette = (things: readonly Thing[]): boolean =>
  !things.some((one) => one.kind === 'shape' && one.told !== undefined) &&
  things.some((one) => !saysNothing(one) && !isPlain(one) && !isSoft(one));
/** How these are colored: some are soft, or black on white, or all have colors that somebody chose. */
export function colorsOf(things: readonly Thing[]): 'soft' | 'plain' | 'own' | undefined {
  if (things.some(isSoft)) return 'soft';
  if (things.some(isPlain)) return 'plain';
  return things.every(saysNothing) ? undefined : 'own';
}
