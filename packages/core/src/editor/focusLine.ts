/**
 * The place that has the focus gets a line around it for who goes there by Tab. After a press it gets none
 * (`data-pointer`), until the focus went elsewhere, nor where only the mouse was used until it came by itself.
 */
import { hasKeys } from './waiting';

export function watchFocus(
  host: HTMLElement,
  /** Whether a press there must not take the focus from the field that is open. */
  isBesideField: (at: EventTarget | null) => boolean,
  onFocus: () => void,
  signal: AbortSignal,
): void {
  // After a tap the browser says so once more as a mouse, and by then the tap may have opened a field
  host.addEventListener(
    'mousedown',
    (event) => {
      if (isBesideField(event.target)) event.preventDefault();
    },
    { signal },
  );
  const page = host.ownerDocument;
  let isByTab = false;
  page.addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Tab') isByTab = true;
    },
    { signal, capture: true },
  );
  page.addEventListener('pointerdown', () => void (isByTab = false), { signal, capture: true });
  host.addEventListener(
    'focus',
    ({ relatedTarget }) => {
      const isInside = relatedTarget instanceof Node && host.contains(relatedTarget);
      if (!isByTab && !isInside) host.dataset['pointer'] = '';
      onFocus();
    },
    // Also when it comes back to a field that waits
    { signal, capture: true },
  );
  host.addEventListener(
    'blur',
    ({ relatedTarget }) => {
      // It may go to a field in the drawing, or come back from one
      if (relatedTarget instanceof Node && host.contains(relatedTarget)) return;
      // Another window in front takes the focus from the page, but not from the drawing in it
      if (!hasKeys(host)) delete host.dataset['pointer'];
    },
    // A field that waited is gone before its event would come up here
    { signal, capture: true },
  );
}
