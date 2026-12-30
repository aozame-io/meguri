import type { ClickEvent } from './events';
import type { Panels } from './panels';

/** Where the list lies over the drawing, it makes way for what was just put there. */
export function makeWay(
  by: ClickEvent | undefined,
  host: HTMLElement | null,
  { narrow }: Panels,
  setPanels: (change: (before: Panels) => Panels) => void,
): void {
  // After a press the next key is for the new shape. Who uses the keyboard stays in the list
  if (by?.detail !== 0) host?.focus({ preventScroll: true });
  if (narrow) setPanels((before) => ({ ...before, shapes: false }));
}
