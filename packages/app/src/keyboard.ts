/**
 * The keyboard of a phone or a tablet lies over the page in Safari, and pushes it up. The app makes itself as high as what
 * is left, so that its bars and the field with the focus are all in sight.
 */
/** A keyboard takes at least so much; the bars of the browser take less. */
const LEAST = 120;

export function watchKeyboard(root: HTMLElement): void {
  const { visualViewport } = globalThis;
  if (!visualViewport) return;
  const fill = (): void => {
    const { height, scale } = visualViewport;
    // Zoomed in, less of the page is seen for another reason
    const isUp = Math.abs(scale - 1) < 0.01 && innerHeight - height > LEAST;
    root.toggleAttribute('data-keyboard', isUp);
    if (isUp) {
      root.style.setProperty('--app-height', `${String(height)}px`);
      scrollTo(0, 0);
    } else root.style.removeProperty('--app-height');
  };
  visualViewport.addEventListener('resize', fill);
  visualViewport.addEventListener('scroll', () => {
    if ('keyboard' in root.dataset) scrollTo(0, 0);
  });
}
