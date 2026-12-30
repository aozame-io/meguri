/** Pulling a gradient on the drawing: its middle, its end, and its colors along the way. Or the widths of a line. */
import { soundBorder } from '../border';
import { add, minus, type Point, type ScreenPoint } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { mark, type Mark } from '../canvas/marks';
import type { View } from '../canvas/view';
import type { Look } from '../look';
import type { Page } from '../model';
import { isBlend, soundPaints, type Paint } from '../paint';
import { angleTo, ofLength, partAt, stopPlace, towards, wayOf } from '../paintPlaces';
import { isLocked, type Placed } from '../shapes/place';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { patched } from './edits';
import { grip } from './grips';
import { only } from './shaping';
import { inBox, shownIn, widenedBy, widthMarks, widthsIn, type Widened } from './widening';

/** The shape, and which of its paints is pulled: 0 is the one at the bottom. Or how wide its line is along its way. */
export type Blending = { readonly id: string; readonly paint: number | 'widths' };
type Blended = { readonly placed: Placed; readonly paint: Paint; readonly index: number };
export type Pulled = Blended | Widened;

export function blendedIn(editor: Editor): Pulled | undefined {
  const { blending, fixed } = editor.state();
  const placed = blending === undefined || fixed ? undefined : only(editor);
  if (blending === undefined || placed?.shape.id !== blending.id) return undefined;
  if (isLocked(editor.scene().family, placed.shape)) return undefined;
  if (blending.paint === 'widths')
    return widthsIn(placed).length === 0 ? undefined : { placed, index: blending.paint };
  const paint = placed.shape.look.paints?.[blending.paint];
  if (paint === undefined || !isBlend(paint)) return undefined;
  return { placed, paint, index: blending.paint };
}

export function blendCommands(editor: Editor) {
  return {
    blended: (): Pulled | undefined => blendedIn(editor),
    /** Shows where a gradient of the chosen shape goes, or how wide its line is, to be pulled. */
    blend(paint: Blending['paint']): void {
      const placed = only(editor);
      if (placed !== undefined && !editor.state().fixed)
        editor.set({
          blending: { id: placed.shape.id, paint },
          shaping: undefined,
          piecing: undefined,
          cropping: undefined,
        });
    },
    endBlending(): void {
      if (editor.state().blending !== undefined) editor.set({ blending: undefined });
    },
  };
}

/** How far the colors stand beside the way, in pixels of the screen: the way has handles of its own. */
const BESIDE = 16;

export function blendMarks(now: Pulled, view: View, touch: boolean): Mark[] {
  if (now.index === 'widths') return widthMarks(now, view, touch);
  const { placed, paint } = now;
  const way = wayOf(paint, placed.box);
  const shown = shownIn(placed, view);
  const [start, end] = [shown(way.start), shown(way.end)];
  const beside: ScreenPoint = ofLength(towards(angleTo(start, end) + 90), BESIDE);
  const dot = (at: ScreenPoint, name: string, r: number, more: Mark['attrs'] = {}): Mark =>
    grip(
      at,
      { 'data-blend': name, style: 'cursor: move' },
      touch,
      mark('circle', { cx: at.x, cy: at.y, r, 'data-part': 'handle', ...more }),
    );
  return [
    mark('path', {
      d: `M${start.x.toFixed(1)} ${start.y.toFixed(1)}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      'data-part': 'way',
    }),
    ...paint.stops.map(({ at, color }, i) => {
      const place = shown(stopPlace(paint, way, at));
      const aside: ScreenPoint =
        paint.as === 'conic' ? ofLength(towards(angleTo(start, place)), BESIDE) : beside;
      return dot(add(place, aside), String(i), 6, { 'data-part': 'stop', fill: color });
    }),
    ...(paint.as === 'linear' ? [] : [dot(start, 'middle', 5)]),
    dot(end, 'end', 5),
  ];
}

/** The paint after a handle was pulled to a place in the box of the shape. Shift holds it to steps of 15 degrees. */
function pulled(paint: Paint, name: string, { box }: Placed, to: Point, isShift: boolean): Paint {
  const way = wayOf(paint, box);
  if (name === 'middle') return { ...paint, across: to.x / box.width, down: to.y / box.height };
  if (name !== 'end') {
    const at = Math.round(partAt(paint, way, to) * 100) / 100;
    return {
      ...paint,
      stops: paint.stops.map((stop, i) => (String(i) === name ? { ...stop, at } : stop)),
    };
  }
  if (paint.as === 'radial' || paint.as === 'diamond')
    return { ...paint, reach: Math.abs(to.x - way.start.x) / (box.width / 2) };
  const from = paint.as === 'linear' ? { x: box.width / 2, y: box.height / 2 } : way.start;
  const angle = angleTo(from, to);
  return { ...paint, angle: isShift ? Math.round(angle / 15) * 15 : Math.round(angle) };
}

type Change = (by: Point, isShift: boolean) => Partial<Look>;
/** What a handle does to the look of the shape when it is pulled so far, in the box of the shape. */
function lookAfter(now: Pulled, name: string, scale: number): Change | undefined {
  const { look } = now.placed.shape;
  if (now.index === 'widths') {
    const widened = widenedBy(now.placed, name, scale);
    return widened && ((by) => ({ border: soundBorder({ ...look.border, widths: widened(by) }) }));
  }
  const { placed, paint, index } = now;
  const way = wayOf(paint, placed.box);
  const stop = paint.stops[Number(name)];
  // It goes on from where it is, and not from where it was taken hold of
  const held =
    name === 'middle' ? way.start : stop === undefined ? way.end : stopPlace(paint, way, stop.at);
  return (by, isShift) => {
    const next = pulled(paint, name, placed, add(held, by), isShift);
    return { paints: soundPaints(look.paints?.map((one, i) => (i === index ? next : one))) };
  };
}

export function blendingAt({ editor }: DragTools, from: Pressed): Drag | undefined {
  const now = blendedIn(editor);
  const name =
    from.target instanceof Element
      ? from.target.closest<SVGElement>('[data-blend]')?.dataset['blend']
      : undefined;
  if (now === undefined || name === undefined) return undefined;
  const { placed } = now;
  const page = editor.page();
  const start = inBox(placed, sheetAt(editor, from));
  const change = lookAfter(now, name, editor.state().view.scale);
  if (change === undefined) return undefined;
  let last: Page = page;
  return {
    move(at) {
      const look = change(minus(inBox(placed, sheetAt(editor, at)), start), at.shift);
      last = patched(page, [placed.shape.id], (thing) =>
        thing.kind === 'shape' ? { ...thing, look: { ...thing.look, ...look } } : thing,
      );
      editor.draft(last);
    },
    end(_, hasMoved) {
      editor.draft(undefined);
      if (hasMoved && last !== page) editor.edit(() => last);
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}

/** Escape and Enter are done with it. */
export function blendingKey(editor: Editor, { key }: KeyboardEvent): boolean {
  if (blendedIn(editor) === undefined || (key !== 'Escape' && key !== 'Enter')) return false;
  editor.set({ blending: undefined });
  return true;
}
