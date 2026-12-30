/** Pulling a gradient on the drawing: its middle, its end, and its colors along the way. */
import { add, middle, minus, turned, type Point, type ScreenPoint } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Page } from '../model';
import { isBlend, soundPaints, type Paint } from '../paint';
import { angleTo, ofLength, partAt, stopPlace, towards, wayOf } from '../paintPlaces';
import { isLocked, type Placed } from '../shapes/place';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { patched } from './edits';
import { grip } from './grips';
import { only } from './shaping';

/** The shape, and which of its paints is pulled: 0 is the one at the bottom. */
export type Blending = { readonly id: string; readonly paint: number };
export type Blended = { readonly placed: Placed; readonly paint: Paint; readonly index: number };

export function blendedIn(editor: Editor): Blended | undefined {
  const { blending, fixed } = editor.state();
  const placed = blending === undefined || fixed ? undefined : only(editor);
  if (blending === undefined || placed?.shape.id !== blending.id) return undefined;
  const paint = placed.shape.look.paints?.[blending.paint];
  if (paint === undefined || !isBlend(paint) || isLocked(editor.scene().family, placed.shape))
    return undefined;
  return { placed, paint, index: blending.paint };
}

export function blendCommands(editor: Editor) {
  return {
    blended: (): Blended | undefined => blendedIn(editor),
    /** Shows where a gradient of the chosen shape goes, to be pulled. */
    blend(paint: number): void {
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
/** From a place in the box of the shape to one on the screen. */
const shownIn =
  ({ box, rotation }: Placed, view: View) =>
  (place: Point): ScreenPoint =>
    toScreen(view, turned(add(box, place), middle(box), rotation));
/** A place on the sheet as one in the box of the shape. */
const inBox = ({ box, rotation }: Placed, at: Point): Point =>
  minus(turned(at, middle(box), -rotation), box);

export function blendMarks({ placed, paint }: Blended, view: View, touch: boolean): Mark[] {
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

export function blendingAt({ editor }: DragTools, from: Pressed): Drag | undefined {
  const now = blendedIn(editor);
  const name =
    from.target instanceof Element
      ? from.target.closest<SVGElement>('[data-blend]')?.dataset['blend']
      : undefined;
  if (now === undefined || name === undefined) return undefined;
  const { placed, paint, index } = now;
  const { id } = placed.shape;
  const page = editor.page();
  const start = sheetAt(editor, from);
  const way = wayOf(paint, placed.box);
  const stop = paint.stops[Number(name)];
  // It goes on from where it is, and not from where it was taken hold of
  const held =
    name === 'middle' ? way.start : stop === undefined ? way.end : stopPlace(paint, way, stop.at);
  let last: Page = page;
  return {
    move(at) {
      const by = minus(inBox(placed, sheetAt(editor, at)), inBox(placed, start));
      const next = pulled(paint, name, placed, add(held, by), at.shift);
      last = patched(page, [id], (thing) =>
        thing.kind === 'shape'
          ? {
              ...thing,
              look: {
                ...thing.look,
                paints: soundPaints(thing.look.paints?.map((one, i) => (i === index ? next : one))),
              },
            }
          : thing,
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
