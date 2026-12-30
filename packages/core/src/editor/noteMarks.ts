/** What is on the drawing for whoever builds it: the sign of what is ready, notes, distances, and what has changed. */
import type { ThingId } from '../brands';
import { gapsBetween } from '../canvas/gaps';
import { boxAround, cornersOf, type Box, type ScreenBox } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Change } from '../comparing';
import { boundsOfAll, type Scene } from '../draw/scene';
import { guessed } from '../draw/text';
import { nameBeside } from '../draw/textBounds';
import type { Note, Tell } from '../handover';
import { isLane } from '../shapes/lanes';
import { cornersOn, type Placed } from '../shapes/place';
import { FAR, fitted } from './componentMarks';
import { wayMarks } from './gapMarks';
import { glowMarks } from './glowMarks';

/** Around a shape, on the screen. */
function boxOn(scene: Scene, view: View, id: ThingId): ScreenBox | undefined {
  const placed = scene.placed.get(id);
  return placed && boxAround(cornersOn(placed).map((corner) => toScreen(view, corner)));
}

export function readyMarks(scene: Scene, view: View, seen: (id: ThingId) => boolean): Mark[] {
  if (view.scale < FAR / 2) return [];
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.ready !== true || !seen(thing.id)) return [];
    const box = boxOn(scene, view, thing.id);
    if (box === undefined) return [];
    const at = `translate(${(box.x + box.width - 8).toFixed(1)} ${(box.y - 12).toFixed(1)})`;
    return [
      mark('g', { 'data-part': 'ready', 'data-on': thing.id, transform: at }, [
        mark('circle', { r: 8 }),
        mark('path', { d: 'M-3.5 0.3 L-1 2.8 L3.5 -2.4' }),
      ]),
    ];
  });
}

/** Those whose two shapes are there. */
export const measureMarks = (scene: Scene, view: View): Mark[] =>
  (scene.page.measures ?? []).flatMap(({ from, to }) => {
    const [one, other] = [boundsOfAll(scene, [from]), boundsOfAll(scene, [to])];
    if (one === undefined || other === undefined) return [];
    return [mark('g', { 'data-part': 'measure' }, wayMarks(gapsBetween(one, other), view))];
  });

/** The rules of CSS that each of them stands for. */
const RULES: Readonly<Record<Tell, RegExp>> = {
  size: /^(?:min-|max-)?(?:width|height):/u,
  fill: /^background:/u,
  stroke: /^(?:border|border-width|outline):/u,
  corners: /^border-radius:/u,
  text: /^(?:color|font-[a-z]+|line-height|letter-spacing|text-[a-z]+):/u,
  layout: /^(?:display|flex-[a-z]+|align-items|justify-[a-z]+|gap|padding|grid-[a-z-]+):/u,
};
const [WIDE, ROW, EDGE, OFF, MOST] = [200, 16, 8, 14, 12];

const WORDS = new Intl.Segmenter(undefined, { granularity: 'word' });
const FONT = { size: 11, family: '', bold: true, italic: false };
/** A text in rows that have room. A word that is too long alone is cut. */
function rowsOf(text: string): string[] {
  return text.split('\n').flatMap((line) => {
    const rows = [''];
    [...WORDS.segment(line)].forEach(({ segment }) => {
      const last = rows.at(-1) ?? '';
      if (last === '' || guessed(last + segment, FONT) <= WIDE)
        rows[rows.length - 1] = last + segment;
      else rows.push(segment.trimStart());
    });
    return rows.map((row) => fitted(row.trimEnd(), WIDE));
  });
}

/** The rows of a note: what somebody wrote, and then how the shape looks. */
function noteRows({ text, tells }: Note, css: string, most: number): string[] {
  const rules = css
    .split('\n')
    .filter((line) => tells.some((tell) => RULES[tell].test(line)))
    .map((line) => fitted(line.replace(/;.*$/u, ''), WIDE));
  const rows = [...(text.trim() === '' ? [] : rowsOf(text.trim())), ...rules];
  return rows.length > most ? [...rows.slice(0, most - 1), '…'] : rows;
}

/** The sign on a shape with a note, while the notes are not all on the drawing. A press on it opens the note. */
export function noteSigns(scene: Scene, view: View, seen: (id: ThingId) => boolean): Mark[] {
  if (view.scale < FAR / 2) return [];
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || !seen(thing.id)) return [];
    const box = (thing.note?.text ?? '').trim() === '' ? undefined : boxOn(scene, view, thing.id);
    if (box === undefined) return [];
    // Beside the sign of what is ready
    const x = box.x + box.width - (thing.ready === true ? 28 : 8);
    const at = `translate(${x.toFixed(1)} ${(box.y - 12).toFixed(1)})`;
    return [
      mark('g', { 'data-part': 'note-sign', 'data-note': thing.id, transform: at }, [
        mark('rect', { x: -8, y: -8, width: 16, height: 16, rx: 4 }),
        mark('path', { d: 'M-4 -3H4M-4 0H4M-4 3H1' }),
      ]),
    ];
  });
}

type Written = {
  seen: (id: ThingId) => boolean;
  cssOf: (id: ThingId) => string;
  most?: number;
  right?: number;
};
/** Each on the right of its shape, in the same size at every zoom. */
export function noteMarks(
  scene: Scene,
  view: View,
  { seen, cssOf, most = MOST, right = Infinity }: Written,
): Mark[] {
  if (view.scale < FAR) return [];
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.note === undefined || !seen(thing.id)) return [];
    const box = boxOn(scene, view, thing.id);
    const rows = noteRows(thing.note, cssOf(thing.id), most);
    if (box === undefined || rows.length === 0) return [];
    const width = Math.max(...rows.map((row) => guessed(row, FONT))) + 2 * EDGE;
    // Where there is no room beside the shape, it lies over it
    const x = Math.max(0, Math.min(box.x + box.width, right - width - OFF - EDGE));
    const y = box.y + Math.min(box.height / 2, 14);
    const height = rows.length * ROW + EDGE;
    const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
    return [
      mark('g', { 'data-part': 'note', 'data-on': thing.id, transform: at }, [
        mark('path', { d: `M0 0H${String(OFF)}` }),
        mark('circle', { r: 3 }),
        mark('rect', { x: OFF, y: -14, width: Number(width.toFixed(1)), height, rx: 4 }),
        ...rows.map((row, i) => mark('text', { x: OFF + EDGE, y: i * ROW + 2 }, [row], String(i))),
      ]),
    ];
  });
}

const TONES = { new: '#1a9f5a', changed: '#e0860b' } as const;
/** The columns of a table that are not as they were, and the table itself only for something else about it. */
function glowing({ id, kind, thing, what, rows = [] }: Change): Pick<Change, 'id' | 'kind'>[] {
  // A frame grows with what is put into it, and that is marked itself
  const isFrame = thing.kind === 'shape' && (thing.container || isLane(thing));
  if (isFrame && kind === 'changed' && what.every((one) => one === 'size')) return [];
  const here = rows.filter((row) => row.kind !== 'gone');
  const isWhole = here.length === 0 || what.some((one) => one !== 'text');
  return [...(isWhole ? [{ id, kind }] : []), ...here.filter((row) => row.id !== id || !isWhole)];
}
/** With the name below it, as a logo has: an edge between the two would lie on the name. */
const withName = (placed: Placed): Box => {
  const name = nameBeside(placed, guessed);
  const all = name && boxAround([placed.box, name].flatMap(cornersOf));
  return all ?? placed.box;
};
/** Around what is new, and around what has changed. What is gone has no place any more. */
export const changeGlows = (scene: Scene, view: View, changes: readonly Change[]): Mark[] =>
  (['new', 'changed'] as const).flatMap((kind) => {
    const ids = changes
      .flatMap(glowing)
      .flatMap((change) => (change.kind === kind ? [change.id] : []));
    const { lines = [], shapes = [] } = Object.groupBy(ids, (id) =>
      scene.lines.has(id) ? 'lines' : 'shapes',
    );
    const color = TONES[kind];
    // As with a marker pen: the text on a line and its arrowhead are read through it
    const marked = glowMarks(scene, view, [{ ids: lines, color, opacity: 0.35 }]);
    const around = glowMarks(scene, view, [{ ids: shapes, color, opacity: 1 }], {
      boxOf: withName,
    });
    around.unshift(mark('g', { 'data-part': 'marked' }, marked));
    return around;
  });
