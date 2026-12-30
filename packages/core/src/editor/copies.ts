/** Copies of things: in the page, and through the clipboard as a `.drawio` text, which other programs read too. */
import { NO_THING, type ThingId } from '../brands';
import { middle, minus, type Box, type Point } from '../canvas/geometry';
import { sceneOf } from '../draw/scene';
import { guessed } from '../draw/text';
import { readDrawio } from '../file/read';
import { writeDrawio } from '../file/write';
import type { End, Line, Page, Shape, Thing } from '../model';
import { around, familyOf, placeOf } from '../shapes/place';
import { isSvg } from '../svg/isSvg';
import type { Editor } from './editor';
import { copied, inserted, moved, renamed, type IsMain } from './edits';
import { wholeTables } from './tableEdits';

/** By the chosen ones: every part of the panels asks for them again. */
const topmosts = new WeakMap<
  readonly string[],
  { readonly things: Page['things']; readonly top: readonly ThingId[] }
>();
/** The things that were chosen themselves, and not something they lie in. For a cell that is its table. */
export function topmost(page: Page, ids: readonly ThingId[]): readonly ThingId[] {
  const before = topmosts.get(ids);
  if (before?.things === page.things) return before.top;
  const family = familyOf(page.things);
  const whole = wholeTables(family, ids);
  const chosen = new Set(whole);
  const top = whole.filter((id) => {
    const thing = family.byId.get(id);
    return thing !== undefined && !around(family, thing).some((outer) => chosen.has(outer.id));
  });
  topmosts.set(ids, { things: page.things, top });
  return top;
}

const standing = (shape: Shape, box: Box, rotation: number): Shape => ({
  ...shape,
  box,
  rotation,
  placed: undefined,
});
/** A line with its ends where they are on the sheet, for those whose shapes do not come along. */
function untied(line: Line, points: readonly Point[], comes: (id: ThingId) => boolean): Line {
  const free = (end: End, point: Point | undefined): End =>
    end.thing === undefined || point === undefined || comes(end.thing)
      ? end
      : { thing: undefined, at: undefined, point };
  return { ...line, from: free(line.from, points[0]), to: free(line.to, points.at(-1)) };
}
const within = (thing: Thing, parent: ThingId): Thing => ({ ...thing, parent });

/** What is copied, with the chosen ones where they stand on the sheet and not in what they lay in. */
export function loose(page: Page, ids: readonly ThingId[]): Thing[] {
  const family = familyOf(page.things);
  const top = new Set(topmost(page, ids));
  const things = copied(page, [...top]);
  const coming = new Set(things.map((thing) => thing.id));
  const { lines, placed } = sceneOf(page, { measure: guessed, live: false });
  /** The ends of a line that is not in the scene, as it is hidden: in the middle of its shapes. */
  const unseenEnds = ({ from, to }: Line): Point[] =>
    [from, to].map((end) => {
      const thing = family.byId.get(end.thing ?? '');
      const spot = thing?.kind === 'shape' ? middle(placeOf(family, thing).box) : end.point;
      return spot ?? { x: 0, y: 0 };
    });
  return things.map((thing) => {
    if (thing.kind === 'line') {
      const points = lines.get(thing.id)?.points ?? unseenEnds(thing);
      return untied(thing, points, (id) => coming.has(id));
    }
    if (thing.kind !== 'shape' || !top.has(thing.id)) return thing;
    const outer = around(family, thing);
    if (outer.every((one) => one.kind === 'layer')) return thing;
    // Hidden things are not in the scene. Where a text on a line is, only the scene knows
    const { box, rotation } = placed.get(thing.id) ?? placeOf(family, thing);
    return standing(thing, box, rotation);
  });
}

/** The last copies that were made in each drawing, with what they were made from. */
const lastCopies = new WeakMap<object, { from: readonly ThingId[]; ids: readonly ThingId[] }>();
export function noteCopies(
  editor: object,
  from: readonly ThingId[],
  ids: readonly ThingId[],
): void {
  lastCopies.set(editor, { from, ids });
}
/** How far the chosen copies were put from what they were made from: the next ones go on by as much. */
export function stepOfCopies(editor: Editor, chosen: readonly ThingId[]): Point | undefined {
  const { from, ids } = lastCopies.get(editor) ?? { from: [], ids: [] };
  if (ids.length === 0 || ids.length !== chosen.length) return undefined;
  if (!chosen.every((id) => ids.includes(id))) return undefined;
  const { byId } = editor.scene().family;
  if (!from.every((id) => byId.has(id))) return undefined;
  const [was, is] = [editor.bounds(from), editor.bounds(ids)];
  const by = was && is && minus(is, was);
  return by === undefined || (by.x === 0 && by.y === 0) ? undefined : by;
}

/** The page with a second one of each chosen thing in front, moved by `by`. */
export function copyOf(
  page: Page,
  ids: readonly ThingId[],
  by: Point,
  layer: ThingId,
): { page: Page; ids: ThingId[] } {
  // What is on the page is in the drawing
  return copiedInto(page, loose(page, ids), by, layer, () => true);
}

/** The page with copies of things from this page or another. */
export function copiedInto(
  page: Page,
  things: readonly Thing[],
  by: Point,
  layer: ThingId,
  isMain: IsMain,
): { page: Page; ids: ThingId[] } {
  const inside = new Set(things.map((thing) => thing.id));
  const fresh = renamed(things, layer, isMain);
  const tops = fresh
    .filter((_, i) => !inside.has(things[i]?.parent ?? NO_THING))
    .map((thing) => thing.id);
  return { page: moved(inserted(page, fresh), tops, by), ids: tops };
}

/** The chosen things as a file of their own. */
export function toClipboard(page: Page, ids: readonly ThingId[], layer: ThingId): string {
  const layers = page.things.filter((thing) => thing.kind === 'layer');
  const inside = loose(page, ids);
  const known = new Set(inside.map((thing) => thing.id));
  const things = inside.map((thing) =>
    known.has(thing.parent ?? NO_THING) ? thing : within(thing, layer),
  );
  return writeDrawio({
    pages: [{ ...page, kept: undefined, things: [...layers, ...things] }],
    kept: undefined,
  });
}

const isDrawing = (text: string): boolean => /^\s*<(?:mxGraphModel|mxfile)[\s>]/u.test(text);
/** Some programs copy their drawings percent-encoded. */
function plainOf(text: string): string {
  if (!/^\s*%3C(?:mxGraphModel|mxfile)/iu.test(text)) return text;
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The things in a copied text, or nothing when it is some other text. */
export async function fromClipboard(text: string): Promise<Thing[] | undefined> {
  const file = plainOf(text);
  if (isSvg(file)) {
    const { readSvg } = await import('../svg/read');
    const shapes = readSvg(file)?.shapes;
    return shapes === undefined ? undefined : [...shapes];
  }
  if (!isDrawing(file)) return undefined;
  const { pages } = await readDrawio(file);
  return (pages[0]?.things ?? []).filter((thing) => thing.kind !== 'layer');
}
