/**
 * Whether somebody goes through the page with Tab and has only come to the drawing on the way: then Tab has to go on, and
 * adds nothing. Any other key, or a press, says that they stay.
 */
export function watchPassing(host: HTMLElement, signal: AbortSignal): () => boolean {
  const isIn = (at: EventTarget | null): boolean => at instanceof Node && host.contains(at);
  let [isPassing, isByTab] = [false, false];
  host.ownerDocument.addEventListener(
    'keydown',
    ({ key, target }) => {
      isByTab = key === 'Tab' && !isIn(target);
      if (key !== 'Tab' && key !== 'Shift') isPassing = false;
    },
    { signal, capture: true },
  );
  host.ownerDocument.addEventListener(
    'pointerdown',
    () => {
      [isPassing, isByTab] = [false, false];
    },
    { signal, capture: true },
  );
  host.addEventListener(
    'focusin',
    ({ relatedTarget }) => {
      if (!isIn(relatedTarget) && isByTab) isPassing = true;
    },
    { signal },
  );
  return () => isPassing;
}
