/** The parts of a slide below each other: its texts, tables, diagrams and pictures. */
import type { Box } from '../canvas/geometry';
import { inserted } from '../editor/edits';
import { layerOf } from '../editor/layers';
import { filled } from '../editor/slideRoom';
import { inColor } from '../editor/theming';
import { toldGroup } from '../editor/toldGroup';
import { newShape } from '../file/fresh';
import type { Page, Shape, Thing } from '../model';
import { TABLE } from '../shapes/tables';
import type { SlideTheme } from '../theme';
import { heightIn, sizeFor, SIZES, textShape, written, type Work } from './letters';
import type { Drawn, Part } from './outline';
import { tableIn } from './table';

export const GAP = 24;
const [WHITE, BLACK] = ['#ffffff', '#000000'];
/** What nobody gave a color has those of the theme. */
function inTheme(thing: Thing, theme: SlideTheme): Thing {
  if (thing.kind === 'layer' || (thing.kind === 'shape' && thing.shape === 'group')) return thing;
  const { look, textLook } = thing;
  const isPlain = look.fill === undefined || look.fill === WHITE;
  const inked = isPlain && textLook.color === BLACK ? inColor(thing, 'color', 'ink', theme) : thing;
  if (look.stroke !== BLACK) return inked;
  if (thing.kind === 'line') return inColor(inked, 'stroke', 'ink', theme);
  const lined = inColor(inked, 'stroke', 'accent1', theme);
  return look.fill === WHITE ? inColor(lined, 'fill', 'paper', theme) : lined;
}

/** What is drawn, as large as the box. */
function drawnIn(page: Page, part: Drawn, box: Box, work: Work): Page {
  const layer = layerOf(page, undefined);
  if (part.kind === 'table') return inserted(page, tableIn(part.rows, box, layer, work));
  if (part.kind === 'picture') {
    const found = work.found.get(part.address);
    if (found === undefined) return page;
    const shape = {
      ...newShape('image', layer, box),
      name: part.alt === '' ? undefined : part.alt,
    };
    return inserted(page, [
      'page' in found ? { ...shape, shows: found.page.id } : { ...shape, image: found.image },
    ]);
  }
  const home = { layer, route: 'around' as const, measure: work.measure };
  const things = toldGroup(part.text, page, home).map((thing) => inTheme(thing, work.theme));
  const [group] = things;
  if (group === undefined) return page;
  return filled(inserted(page, things), [group.id], work.measure, box) ?? page;
}

/** The parts below each other: texts as high as they are, and what is drawn in the room that is left. */
export function stacked(
  page: Page,
  parts: readonly Part[],
  box: Box,
  work: Work,
  slot: 'body' | undefined,
): Page {
  const layer = layerOf(page, undefined);
  const { measure } = work;
  const drawn = parts.filter((part) => part.kind !== 'text');
  const [said, ...others] = parts.filter((part) => part.kind === 'text');
  if (drawn.length === 0)
    return said === undefined
      ? page
      : inserted(page, [written(textShape(layer, said.text, slot), box, work)]);
  // Beside a few points a diagram has room, and a table needs all of the width
  const isBeside =
    drawn.length === 1 &&
    others.length === 0 &&
    said !== undefined &&
    said.lines > 2 &&
    drawn[0]?.kind !== 'table';
  if (isBeside && box.width > box.height) {
    const left = Math.round(box.width * 0.36);
    const right = { ...box, x: box.x + left + GAP, width: box.width - left - GAP };
    const [first, second] = [said, drawn[0]].filter((part) => part !== undefined);
    if (first?.kind !== 'text' || second === undefined || second.kind === 'text') return page;
    const text = written(textShape(layer, first.text, slot), { ...box, width: left }, work);
    return drawnIn(inserted(page, [text]), second, right, work);
  }
  const most = (box.height * 0.45) / Math.max(1, parts.length - drawn.length);
  const texts = new Map(
    parts.flatMap((part): [Part, Shape][] => {
      if (part.kind !== 'text') return [];
      const shape = textShape(layer, part.text, slot);
      const size = sizeFor(shape, { ...box, height: most }, measure, SIZES.slice(2));
      const height = Math.min(most, heightIn(shape, box.width, size, measure));
      return [[part, { ...shape, box: { ...box, height }, textLook: { ...shape.textLook, size } }]];
    }),
  );
  const high = [...texts.values()].reduce((sum, shape) => sum + shape.box.height, 0);
  const gaps = GAP * (parts.length - 1);
  const each = Math.max(40, (box.height - high - gaps) / drawn.length);
  let { y } = box;
  return parts.reduce((now, part) => {
    const text = texts.get(part);
    const at = { ...box, y, height: text?.box.height ?? each };
    if (part.kind === 'text') {
      y += at.height + GAP;
      return text === undefined ? now : inserted(now, [{ ...text, box: at }]);
    }
    const next = drawnIn(now, part, at, work);
    // A table with few rows leaves room, and what follows comes right below it
    const table = next.things.findLast((thing) => thing.kind === 'shape' && thing.shape === TABLE);
    const used = part.kind === 'table' && table?.kind === 'shape' ? table.box.height : at.height;
    y += used + GAP;
    return next;
  }, page);
}
