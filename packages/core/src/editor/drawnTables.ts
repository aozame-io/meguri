import { NO_THING } from '../brands';
import type { Box } from '../canvas/geometry';
import { fromCatalog } from '../catalog/placed';
import { rowsFrom } from '../database/freeText';
import { rowsOf } from '../database/tables';
/** Makes a table of a database of a shape that was drawn freely, and of the texts that lie on it. */
import { isDesigned } from '../designs/known';
import type { Measure } from '../draw/text';
import { newShape } from '../file/fresh';
import { plain, richOf, type Look, type Page, type Shape, type TextLook } from '../model';
import { isLocked, type Family } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { ROW } from '../written/sizes';
import { beginningAt } from './across';
import { meansOf } from './before';
import { newRow, widened } from './dataRows';
import { retied } from './edits';
import { followed, FORMLESS } from './kinds';
import { ROW_STACK } from './newShapes';

/** How far a text may stand over the edge of what it lies on. */
const OVER = 2;
const isWithin = (box: Box, { width, height }: Box): boolean =>
  box.x >= -OVER &&
  box.y >= -OVER &&
  box.x + box.width <= width + OVER &&
  box.y + box.height <= height + OVER &&
  box.width * box.height < width * height;

/** What lies on a shape, with its place on that. */
type Inner = { readonly shape: Shape; readonly box: Box; readonly isInside: boolean };
const isPart = (thing: { readonly kind: string; readonly hidden: boolean }): thing is Shape =>
  thing.kind === 'shape' && !thing.hidden;
function innerOf(family: Family, shape: Shape): Inner[] {
  const inside = (family.within.get(shape.id) ?? [])
    .filter(isPart)
    .map((one) => ({ shape: one, box: one.box, isInside: true }));
  const { x, width } = shape.box;
  const beside = beginningAt(family.within.get(shape.parent) ?? [], x - OVER, x + width + OVER)
    .filter(({ id, rotation }) => id !== shape.id && rotation === 0 && shape.rotation === 0)
    .map((one) => {
      const box = { ...one.box, x: one.box.x - shape.box.x, y: one.box.y - shape.box.y };
      return { shape: one, box, isInside: false };
    })
    .filter(({ box }) => isWithin(box, shape.box));
  return [...inside, ...beside];
}

const linesIn = ({ text }: Shape): string[] =>
  plain(text)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
/** The texts from above to below, with those together that stand beside each other. */
function bandsOf(inner: readonly Inner[]): Inner[][] {
  const bands: Inner[][] = [];
  inner
    .toSorted((a, b) => a.box.y - b.box.y)
    .forEach((one) => {
      const last = bands.at(-1);
      const [first] = last ?? [];
      const middle = one.box.y + one.box.height / 2;
      if (last !== undefined && first !== undefined && middle < first.box.y + first.box.height)
        last.push(one);
      else bands.push([one]);
    });
  return bands.map((band) => band.toSorted((a, b) => a.box.x - b.box.x));
}

/** The lines of a table before they are read as columns. One that is a shape by itself stays that shape. */
type Line = { readonly text: string; readonly from?: Inner | undefined };
export type Plan = {
  readonly title: string;
  readonly lines: readonly Line[];
  /** Shapes whose text is in the table now, and that are no rows. */
  readonly others: readonly Inner[];
};
/** How a shape would be a table. Nothing for what is one already, and for what is an area with other things in it. */
export function planFor(family: Family, shape: Shape): Plan | undefined {
  if (
    FORMLESS.has(shape.shape) ||
    isDesigned(shape) ||
    shape.hidden ||
    shape.placed !== undefined ||
    shape.image !== undefined ||
    shape.chart !== undefined ||
    shape.component !== undefined ||
    shape.copyOf !== undefined ||
    shape.told?.text !== undefined ||
    fromCatalog(shape) !== undefined ||
    spotOf(family, shape) !== undefined ||
    isLocked(family, shape) ||
    rowsOf(family, shape) !== undefined
  )
    return undefined;
  const inner = innerOf(family, shape);
  const said = inner.filter((one) => linesIn(one.shape).length > 0);
  const isRow = ({ shape: one, box }: Inner): boolean =>
    one.placed === undefined &&
    one.image === undefined &&
    one.copyOf === undefined &&
    one.component === undefined &&
    !isLocked(family, one) &&
    (family.within.get(one.id) ?? []).length === 0 &&
    (one.shape === 'text' || (!one.container && box.width >= shape.box.width / 2));
  if (!said.every(isRow)) return undefined;
  if (shape.container && inner.length > 0 && said.length === 0) return undefined;
  const [own, ...below] = linesIn(shape);
  const others = inner.filter((one) => one.shape.shape === 'line' && !said.includes(one));
  const lines: Line[] = below.map((text) => ({ text }));
  let title = own;
  bandsOf(said).forEach((band) => {
    const texts = band.map((one) => linesIn(one.shape));
    const all = band.length === 1 ? (texts[0] ?? []) : [texts.flat().join(' ')];
    const [first] = band;
    if (title === undefined) {
      const [head, ...rest] = all;
      title = head;
      // The one with the title comes first of the others
      others.unshift(...band);
      lines.push(...rest.map((text) => ({ text })));
    } else if (band.length === 1 && all.length === 1)
      lines.push({ text: all[0] ?? '', from: first });
    else {
      others.push(...band);
      lines.push(...all.map((text) => ({ text })));
    }
  });
  return { title: title ?? '', lines, others };
}

/** How it lay on the table: without a parent where it was only on top of that. */
const lying = ({ shape, box, isInside }: Inner): Shape => ({
  ...shape,
  box,
  parent: isInside ? shape.parent : undefined,
});

/** The look of a table that is made of something with this look: what was changed by hand stays. */
export const tableLook = ({ shape, box, look }: Shape): Look => ({
  ...followed(look, newShape(shape, NO_THING, box).look, newShape('swimlane', NO_THING, box).look),
  rounded: false,
});
export function tableTextLook({ box, textLook: { family, color } }: Shape): TextLook {
  return { ...newShape('swimlane', NO_THING, box).textLook, family, color };
}

/** The page with the shape as a table. `name` is what it is called when nothing is written there. */
export function withTable(
  page: Page,
  shape: Shape,
  { title: head, lines, others }: Plan,
  { name, measure }: { name: string; measure: Measure },
): Page {
  const title = head === '' ? name : head;
  const texts = rowsFrom(
    title,
    lines.map(({ text }) => text),
  );
  const { width } = shape.box;
  const isLoose = (i: number): boolean => lines[i]?.from === undefined;
  const rows = texts.map((text, i): Shape => {
    const fresh = newRow(shape.id, text, width, (i + 1) * ROW);
    const from = lines[i]?.from;
    if (from === undefined) return fresh;
    return {
      ...fresh,
      ...about(from.shape),
      id: from.shape.id,
      means: meansOf('column', { thing: lying(from), said: text }),
    };
  });
  const lane = newShape('swimlane', NO_THING, shape.box);
  const table: Shape = {
    ...shape,
    shape: 'swimlane',
    way: undefined,
    params: { ...lane.params, startSize: ROW },
    box: { ...shape.box, height: (rows.length + 1) * ROW },
    text: richOf(title),
    look: tableLook(shape),
    textLook: tableTextLook(shape),
    container: true,
    collapsed: false,
    foldable: lane.foldable,
    otherSize: undefined,
    stack: ROW_STACK,
    sizing: { height: 'content' },
    means: meansOf('table', {
      thing: shape,
      said: [title, ...texts.filter((_, i) => isLoose(i))].join('\n'),
      others: others.map(lying),
    }),
  };
  const swallowed = others.map((one) => one.shape.id);
  const tied = retied(page, swallowed, shape.id);
  const gone = new Set([...swallowed, ...rows.map(({ id }) => id)]);
  const whole = [table, ...rows];
  const things = tied.things.flatMap((thing) => {
    if (thing.id === shape.id) return whole;
    return gone.has(thing.id) ? [] : [thing];
  });
  return widened({ ...page, things }, shape.id, measure);
}
/** What is known of a thing whatever it looks like. */
const about = ({
  name,
  link,
  tooltip,
  data,
  placeholders,
  tags,
  told,
  enters,
  kept,
}: Shape): Partial<Shape> => ({
  name,
  link,
  tooltip,
  data,
  placeholders,
  tags,
  told,
  enters,
  kept,
});
