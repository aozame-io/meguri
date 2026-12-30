/** Pulling a gradient on the drawing: its middle, its end, and its colors along the way. Or the widths of a line. */
import { soundBorder } from '../border';
import { add, minus, type Box, type Point, type ScreenPoint } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { mark, type Mark } from '../canvas/marks';
import type { View } from '../canvas/view';
import type { Look } from '../look';
import type { Page } from '../model';
import { isBlend, soundPaints, type Paint } from '../paint';
import { angleTo, ofLength, partAt, stopPlace, towards, wayOf } from '../paintPlaces';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { patched } from './edits';
import { grip } from './grips';
import { heldIn, inBox, shownIn, type Held } from './held';
import { widenedBy, widthMarks, widthsIn, type Widened } from './widening';

/** What is pulled of a thing: one of its paints over the fill, or over its line, or how wide its line is along its way. */
export type Blend =
  | { readonly of: 'fill' | 'line'; readonly paint: number }
  | { readonly of: 'widths' };
export type Blending = Blend & { readonly id: string };
type Blended = {
  readonly held: Held;
  readonly of: 'fill' | 'line';
  readonly paint: Paint;
  /** Among the paints: 0 is the one at the bottom. */
  readonly index: number;
  /** What the paint goes through, in the box of the thing. */
  readonly area: Box;
};
export type Pulled = Blended | Widened;

const paintsIn = ({ thing, border }: Held, of: Blended['of']): readonly Paint[] | undefined =>
  of === 'line' ? border?.paints : thing.look.paints;
export function blendedIn(editor: Editor): Pulled | undefined {
  const { blending, fixed } = editor.state();
  const held = blending === undefined || fixed ? undefined : heldIn(editor);
  if (blending === undefined || held?.thing.id !== blending.id) return undefined;
  if (blending.of === 'widths')
    return widthsIn(held).length === 0 ? undefined : { held, of: blending.of };
  const { of, paint: index } = blending;
  const paint = paintsIn(held, of)?.[index];
  if (paint === undefined || !isBlend(paint)) return undefined;
  const area = of === 'line' ? held.area() : { ...held.box, x: 0, y: 0 };
  return area && { held, of, paint, index, area };
}

export function blendCommands(editor: Editor) {
  return {
    blended: (): Pulled | undefined => blendedIn(editor),
    /** Shows where a gradient of the chosen thing goes, or how wide its line is, to be pulled. */
    blend(what: Blend): void {
      const held = heldIn(editor);
      if (held !== undefined && !editor.state().fixed)
        editor.set({
          blending: { ...what, id: held.thing.id },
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
  if (now.of === 'widths') return widthMarks(now, view, touch);
  const { held, paint, area } = now;
  const way = wayOf(paint, area);
  const onSheet = shownIn(held, view);
  const shown = (at: Point): ScreenPoint => onSheet(add(area, at));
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

/** The paint after a handle was pulled to a place in what it goes through. Shift holds it to steps of 15 degrees. */
function pulled(paint: Paint, name: string, box: Box, to: Point, isShift: boolean): Paint {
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
  const { look } = now.held.thing;
  if (now.of === 'widths') {
    const widened = widenedBy(now.held, name, scale);
    return widened && ((by) => ({ border: soundBorder({ ...look.border, widths: widened(by) }) }));
  }
  const { held, of, paint, index, area } = now;
  const way = wayOf(paint, area);
  const stop = paint.stops[Number(name)];
  // It goes on from where it is, and not from where it was taken hold of
  const from =
    name === 'middle' ? way.start : stop === undefined ? way.end : stopPlace(paint, way, stop.at);
  return (by, isShift) => {
    const next = pulled(paint, name, area, add(from, by), isShift);
    const paints = paintsIn(held, of)?.map((one, i) => (i === index ? next : one));
    return of === 'line'
      ? { border: soundBorder({ ...look.border, paints }) }
      : { paints: soundPaints(paints) };
  };
}

export function blendingAt({ editor }: DragTools, from: Pressed): Drag | undefined {
  const now = blendedIn(editor);
  const name =
    from.target instanceof Element
      ? from.target.closest<SVGElement>('[data-blend]')?.dataset['blend']
      : undefined;
  if (now === undefined || name === undefined) return undefined;
  const { held } = now;
  const page = editor.page();
  const start = inBox(held, sheetAt(editor, from));
  const change = lookAfter(now, name, editor.state().view.scale);
  if (change === undefined) return undefined;
  let last: Page = page;
  return {
    move(at) {
      const look = change(minus(inBox(held, sheetAt(editor, at)), start), at.shift);
      last = patched(page, [held.thing.id], (thing) =>
        thing.kind === 'layer' ? thing : { ...thing, look: { ...thing.look, ...look } },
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
