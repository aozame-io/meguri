/** A text that is a letter or two too long for a new box: rather than leave them alone in a line, the box gets wider. */
import type { ThingId } from '../brands';
import { broken, measureOn, type Measure } from '../draw/text';
import type { Page, RichText, Thing } from '../model';
import { settledLetters } from '../runs';
import { canFitText, widthInside } from '../shapes/fitting';
import { withRoom } from './diamonds';
import { patched, withText, withTextLook } from './edits';
import { sizeOf } from './newShapes';

/** The width goes by this, so that the middle and the edges stay on the grid. */
const STEP = 20;
/** As much wider as it gets at most: the next box beside it is not far. */
const MOST = 3 * STEP;
const BOXES: ReadonlySet<string> = new Set([
  'rectangle',
  'roundedRectangle',
  'process',
  'terminator',
]);

/** One that has another size than a new one was given it by somebody, and keeps it. */
const withoutStray = (page: Page, id: ThingId, measure: Measure): Page =>
  patched(page, [id], (thing) => {
    if (thing.kind !== 'shape' || !BOXES.has(thing.shape) || !canFitText(thing)) return thing;
    const { box, text, textLook, sizing, shape } = thing;
    const { width, height } = sizeOf(shape);
    if (!textLook.wraps || sizing !== undefined || box.width !== width || box.height !== height)
      return thing;
    const own = measureOn(page, measure);
    const room = widthInside(thing);
    const lines = broken(text, textLook, own, room);
    const last = lines.at(-1);
    if (lines.length < 2 || last === undefined || last.width > 2 * textLook.size) return thing;
    const missing = Math.max(...broken(text, textLook, own).map((line) => line.width)) - room;
    const more = Math.ceil((missing + 1) / STEP) * STEP;
    if (more <= 0 || more > MOST) return thing;
    return { ...thing, box: { ...box, x: box.x - more / 2, width: width + more } };
  });

/** The page after somebody wrote in a shape: with room for it in a new box and in a diamond. */
export const roomFor = (page: Page, id: ThingId, measure: Measure): Page =>
  withRoom(withoutStray(page, id, measure), [id], measure);

/** The page with what was written in the field. */
export function written(
  page: Page,
  { id, ...thing }: Thing,
  text: RichText,
  measure: Measure,
): Page {
  if (thing.kind === 'layer') return page;
  const settled = settledLetters(text, thing.textLook);
  const next = withTextLook(withText(page, id, settled.text), [id], settled.look);
  return roomFor(next, id, measure);
}
