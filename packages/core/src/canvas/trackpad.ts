/**
 * A pinch on a trackpad in Safari. Other browsers send a wheel with Ctrl for it; Safari has events of its own, and zooms
 * the whole page unless they are taken.
 */
type Pinched = {
  /** How far apart the fingers are, compared to when they came down. */
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
};

const NAMES = ['gesturestart', 'gesturechange', 'gestureend'];
/** TypeScript does not know these events. */
const isPinched = (event: Event): event is Event & Pinched =>
  'scale' in event &&
  typeof event.scale === 'number' &&
  'clientX' in event &&
  typeof event.clientX === 'number' &&
  'clientY' in event &&
  typeof event.clientY === 'number';

export type TrackpadOptions = {
  /** Something in the element that is zoomed by itself. */
  leaves: (target: EventTarget | null) => boolean;
  /** Two fingers on the glass send these events too, and are followed one by one already. */
  isTouched: () => boolean;
  /** The step from the last event to this one. */
  zoom: (by: number, at: Pinched) => void;
  signal: AbortSignal;
};

export function holdTrackpad(
  element: HTMLElement,
  { leaves, isTouched, zoom, signal }: TrackpadOptions,
): void {
  let last = 1;
  const pinched = (event: Event): void => {
    if (!isPinched(event) || leaves(event.target)) return;
    event.preventDefault();
    if (event.type === 'gesturechange' && !isTouched() && last > 0) zoom(event.scale / last, event);
    last = event.type === 'gesturechange' ? event.scale : 1;
  };
  NAMES.forEach((name) => {
    element.addEventListener(name, pinched, { signal, passive: false });
  });
}
