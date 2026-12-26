/** After a press the place that has the focus gets no line around it (`data-pointer`), until the focus went elsewhere. */
import { hasKeys } from './waiting';

export function watchFocus(host: HTMLElement, onFocus: () => void, signal: AbortSignal): void {
  // Also when it comes back to a field that waits
  host.addEventListener('focus', onFocus, { signal, capture: true });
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
