import type { ThingId } from '../brands';
import { add, middle, minus, turned, type Point, type ScreenPoint } from '../canvas/geometry';
/** The signs of comments on the drawing: buttons over it, in the same size at every zoom, and the press that puts a new one. */
import type { Drag, Pressed } from '../canvas/gestures';
import { toScreen, toSheet, type View } from '../canvas/view';
import type { CommentPlace } from '../comment';
import type { Scene } from '../draw/scene';
import { pointOn } from '../shapes/place';
import type { Editor } from './editor';
import { thingAt } from './picking';
import { STEPS } from './shapingHands';

export type Pin = CommentPlace & {
  readonly id: string;
  /** What is seen on it: a number. */
  readonly sign: string;
  /** What it is, for screen readers. */
  readonly label: string;
  readonly isOpen: boolean;
};
export type PinOptions = {
  readonly pins: () => readonly Pin[];
  readonly onPress: (id: string) => void;
  /** Where a sign was moved to. Left out, they stay. */
  readonly onMove?: ((id: string, place: CommentPlace) => void) | undefined;
};

/** On the sheet. `undefined` while the shape that it goes with is not there or not seen. */
export function spotOfComment(scene: Scene, { on, place }: CommentPlace): Point | undefined {
  if (on === undefined) return place;
  const placed = scene.placed.get(on);
  return placed === undefined ? undefined : pointOn(placed, place);
}

const short = (value: number): number => Math.round(value * 1000) / 1000;
/** Where a comment at that point of the sheet belongs: to the shape there, or to the page. */
export function placeAt(scene: Scene, id: ThingId | undefined, { x, y }: Point): CommentPlace {
  const placed = id === undefined ? undefined : scene.placed.get(id);
  if (placed === undefined || placed.box.width === 0 || placed.box.height === 0)
    return { place: { x: Math.round(x), y: Math.round(y) } };
  const { box, rotation } = placed;
  const at = turned({ x, y }, middle(box), -rotation);
  const place = { x: short((at.x - box.x) / box.width), y: short((at.y - box.y) / box.height) };
  return { on: id, place };
}

/** A press that puts a comment there when it is let go in its place. */
export const commenting = (
  editor: Editor,
  pressed: Pressed,
  put: (place: CommentPlace) => void,
): Drag => ({
  move() {
    // It counts where it began
  },
  end(_, hasMoved) {
    if (hasMoved) return;
    editor.set({ tool: 'select' });
    const at = toSheet(editor.state().view, pressed.at);
    put(placeAt(editor.scene(), thingAt(pressed.target), at));
  },
  cancel() {
    // Nothing was done yet
  },
});

/** The sign of what is still written: it has no comment to move. */
export const DRAFT_PIN = '+';
/** How far a press may slip, in pixels. */
const SLOP = 4;
const pointOf = ({ clientX, clientY }: PointerEvent): ScreenPoint => ({ x: clientX, y: clientY });

export type PinLayer = {
  draw: (scene: Scene, view: View) => void;
  holds: (target: EventTarget | null) => boolean;
  destroy: () => void;
};
export function createPins(
  host: HTMLElement,
  editor: Editor,
  { pins, onPress, onMove }: PinOptions,
): PinLayer {
  const layer = host.ownerDocument.createElement('div');
  layer.className = 'meguri-pins';
  host.append(layer);
  const shown = new Map<string, HTMLButtonElement>();
  /** The sign that is dragged: where the pointer took it, and how far it is by now. */
  let held: { id: string; from: ScreenPoint; by: ScreenPoint; hasMoved: boolean } | undefined;
  /** The click that comes after a drag opens nothing. */
  let dropped: string | undefined;
  const spotNow = (id: string): Point | undefined => {
    const pin = pins().find((one) => one.id === id);
    return pin && spotOfComment(editor.scene(), pin);
  };
  const letGo = (): void => {
    held = undefined;
    editor.set({});
  };
  /** The thing below a place of the window, as if no sign were there. */
  const below = (x: number, y: number): ThingId | undefined => {
    const all = host.ownerDocument.elementsFromPoint(x, y);
    return all.flatMap((one) => (host.contains(one) ? (thingAt(one) ?? []) : []))[0];
  };
  const holdMoves = (id: string, button: HTMLButtonElement, move: NonNullable<typeof onMove>) => {
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || id === DRAFT_PIN) return;
      // One that a test makes up has no pointer to hold
      if (event.isTrusted) button.setPointerCapture(event.pointerId);
      dropped = undefined;
      held = { id, from: pointOf(event), by: { x: 0, y: 0 }, hasMoved: false };
    });
    button.addEventListener('pointermove', (event) => {
      if (held?.id !== id) return;
      const by = minus(pointOf(event), held.from);
      const hasMoved = held.hasMoved || Math.hypot(by.x, by.y) > SLOP;
      held = { ...held, by, hasMoved };
      if (hasMoved) editor.set({});
    });
    button.addEventListener('pointerup', () => {
      const [was, spot] = [held, spotNow(id)];
      if (was?.id !== id) return;
      if (!was.hasMoved || spot === undefined) {
        held = undefined;
        return;
      }
      // Its corner is what stands on the place, and not the pointer
      const { view } = editor.state();
      const at = add(toScreen(view, spot), was.by);
      const { left, top } = host.getBoundingClientRect();
      move(id, placeAt(editor.scene(), below(left + at.x, top + at.y), toSheet(view, at)));
      letGo();
      dropped = id;
    });
    button.addEventListener('pointercancel', letGo);
    button.addEventListener('keydown', (event) => {
      const by = STEPS[event.key];
      const [pin, spot] = [pins().find((one) => one.id === id), spotNow(id)];
      if (by === undefined || pin === undefined || spot === undefined || id === DRAFT_PIN) return;
      event.preventDefault();
      const far = event.shiftKey ? 1 : 10;
      move(id, placeAt(editor.scene(), pin.on, add(spot, { x: by.x * far, y: by.y * far })));
    });
  };
  const buttonFor = (id: string): HTMLButtonElement => {
    const button = host.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'meguri-pin';
    button.addEventListener('click', (event) => {
      const isDrop = dropped === id && event.detail !== 0;
      dropped = undefined;
      if (!isDrop) onPress(id);
    });
    if (onMove !== undefined) holdMoves(id, button, onMove);
    shown.set(id, button);
    layer.append(button);
    return button;
  };
  return {
    draw(scene, view) {
      const left = new Set(shown.keys());
      pins().forEach((pin) => {
        const spot = spotOfComment(scene, pin);
        if (spot === undefined) return;
        left.delete(pin.id);
        const button = shown.get(pin.id) ?? buttonFor(pin.id);
        if (button.textContent !== pin.sign) button.textContent = pin.sign;
        button.setAttribute('aria-label', pin.label);
        button.setAttribute('aria-pressed', String(pin.isOpen));
        const at = toScreen(view, spot);
        const isHeld = held?.id === pin.id && held.hasMoved;
        const { x, y } = isHeld && held !== undefined ? add(at, held.by) : at;
        button.toggleAttribute('data-held', isHeld);
        button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      });
      left.forEach((id) => {
        shown.get(id)?.remove();
        shown.delete(id);
      });
    },
    holds: (target) => target instanceof Node && layer.contains(target),
    destroy() {
      layer.remove();
    },
  };
}
