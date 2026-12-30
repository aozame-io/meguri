/**
 * What of a large drawing the browser has to know while the graphics card paints it: the things around the pointer. They lie unseen where
 * they are painted, so that the browser finds the one that is hit, with its cursor and its tooltip, as it does in a small drawing.
 */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import { reachOf, type Seen } from './sight';

/** So far around the pointer they are there, in the units of the screen: it is there before the next event. */
const AROUND = 24;
const KINDS = ['pointerdown', 'pointermove', 'dblclick', 'contextmenu'];

/** Those of the things seen that are around the pointer, from the back to the front. */
export function around(scene: Scene, { ids }: Seen, at: Point, scale: number): readonly ThingId[] {
  const room = AROUND / scale;
  return [...ids].filter((id) => {
    const box = reachOf(scene, id);
    return (
      box !== undefined &&
      at.x >= box.x - room &&
      at.x <= box.x + box.width + room &&
      at.y >= box.y - room &&
      at.y <= box.y + box.height + room
    );
  });
}

/**
 * Before anybody hears of the pointer, `place` puts the things there, and says whether it did. Then the event tells of the one that is
 * under it now, which was not there when the browser looked.
 */
export function holdTouch(
  host: HTMLElement,
  paper: Element,
  place: (event: MouseEvent) => boolean,
  signal: AbortSignal,
): void {
  const root = host.getRootNode();
  const touch = (event: Event): void => {
    const { target } = event;
    if (!(event instanceof MouseEvent) || !(target instanceof Element)) return;
    // Anything else lies over the drawing, or has the pointer until it is let go
    if (target !== host && !paper.contains(target)) return;
    if (event instanceof PointerEvent && host.hasPointerCapture(event.pointerId)) return;
    if (!place(event) || !(root instanceof Document || root instanceof ShadowRoot)) return;
    const found = root.elementFromPoint(event.clientX, event.clientY);
    if (found !== null && found !== target && host.contains(found))
      Object.defineProperty(event, 'target', { value: found, configurable: true });
  };
  KINDS.forEach((kind) => {
    host.addEventListener(kind, touch, { signal, capture: true });
  });
}
