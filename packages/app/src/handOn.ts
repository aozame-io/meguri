/** With the focus on nothing, as when the app has just opened, the keys are for the drawing. */

/** These go through the page, or press what has the focus. */
const STAY = new Set(['Tab', 'Enter', ' ', 'Shift', 'Control', 'Alt', 'Meta']);

/** Gives a key to the drawing. `true` when it went there, and everything that hears it did so already. */
export function handOn(event: KeyboardEvent): boolean {
  if (event.target !== document.body || event.defaultPrevented || STAY.has(event.key)) return false;
  if (document.querySelector('dialog[open]') !== null) return false;
  const drawing = document.querySelector<HTMLElement>('.meguri-canvas[role="application"]');
  if (drawing?.closest('[inert]') !== null) return false;
  drawing.focus({ preventScroll: true });
  // An event cannot go twice
  if (!drawing.dispatchEvent(new KeyboardEvent('keydown', event))) event.preventDefault();
  return true;
}
