import { middle, turned, type Point } from '../canvas/geometry';
/** The signs of comments on the drawing: buttons over it, in the same size at every zoom, and the press that puts a new one. */
import type { Drag, Pressed } from '../canvas/gestures';
import { toScreen, toSheet, type View } from '../canvas/view';
import type { CommentPlace } from '../comment';
import type { Scene } from '../draw/scene';
import { pointOn } from '../shapes/place';
import type { Editor } from './editor';
import { thingAt } from './picking';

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
};

/** On the sheet. `undefined` while the shape that it goes with is not there or not seen. */
export function spotOfComment(scene: Scene, { on, place }: CommentPlace): Point | undefined {
  if (on === undefined) return place;
  const placed = scene.placed.get(on);
  return placed === undefined ? undefined : pointOn(placed, place);
}

const short = (value: number): number => Math.round(value * 1000) / 1000;
/** Where a comment at that point of the sheet belongs: to the shape there, or to the page. */
export function placeAt(scene: Scene, id: string | undefined, { x, y }: Point): CommentPlace {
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

export type PinLayer = {
  draw: (scene: Scene, view: View) => void;
  holds: (target: EventTarget | null) => boolean;
  destroy: () => void;
};
export function createPins(host: HTMLElement, { pins, onPress }: PinOptions): PinLayer {
  const layer = host.ownerDocument.createElement('div');
  layer.className = 'meguri-pins';
  host.append(layer);
  const shown = new Map<string, HTMLButtonElement>();
  const add = (id: string): HTMLButtonElement => {
    const button = host.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'meguri-pin';
    button.addEventListener('click', () => {
      onPress(id);
    });
    shown.set(id, button);
    layer.append(button);
    return button;
  };
  return {
    draw(scene, view) {
      const left = new Set(shown.keys());
      for (const pin of pins()) {
        const spot = spotOfComment(scene, pin);
        if (spot === undefined) continue;
        left.delete(pin.id);
        const button = shown.get(pin.id) ?? add(pin.id);
        if (button.textContent !== pin.sign) button.textContent = pin.sign;
        button.setAttribute('aria-label', pin.label);
        button.setAttribute('aria-pressed', String(pin.isOpen));
        const { x, y } = toScreen(view, spot);
        button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      }
      for (const id of left) {
        shown.get(id)?.remove();
        shown.delete(id);
      }
    },
    holds: (target) => target instanceof Node && layer.contains(target),
    destroy() {
      layer.remove();
    },
  };
}
