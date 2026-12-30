/**
 * The things of the drawing on a canvas, painted by the graphics card (`../painter/brush.ts`). The SVG of the stage stays below it: with
 * the paper and the grid, and with the things too, unseen, so that the browser says as ever what is under the pointer. Until the
 * canvas can paint, and wherever it cannot, the things in the SVG are seen.
 */
import type { Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { onFonts } from '../draw/webFonts';
import type { Brush } from '../painter/brush';
import { cardOf } from '../painter/card';

/** The view rests when it has kept its scale so long, in milliseconds. Then the letters are made sharp. */
const REST = 120;

export type DrawnLayer = {
  /** `false` when the browser has to draw them. */
  draw: (marks: readonly Mark[], view: View, size: Size, moves: boolean) => boolean;
  hide: () => void;
  destroy: () => void;
};

/** Without a real graphics card, the browser is as quick as long as no more things than this are seen. */
const MANY = 2000;

/** `again`: it can paint now, or no longer, or what it painted is another now. `before`: what lies over it. */
export function createDrawnLayer(host: HTMLElement, before: Node, again: () => void): DrawnLayer {
  const page = host.ownerDocument;
  const window = page.defaultView;
  const canvas = page.createElement('canvas');
  canvas.className = 'meguri-drawn';
  canvas.ariaHidden = 'true';
  canvas.hidden = true;
  before.parentNode?.insertBefore(canvas, before);
  const stop = new AbortController();
  const { signal } = stop;
  let brush: Brush | undefined;
  let isPrinting = false;
  let scale: number | undefined;
  let rest: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let last: Parameters<DrawnLayer['draw']> | undefined;
  /** What the browser said of the marks that it has to draw itself, until there are others. */
  let refused: readonly Mark[] | undefined;

  const giveUp = (): void => {
    brush?.destroy();
    brush = undefined;
    canvas.hidden = true;
  };
  const still = window?.matchMedia('(prefers-reduced-motion: reduce)');
  const paint = (quick: boolean): boolean => {
    if (brush === undefined || last === undefined) return false;
    const [marks, view, size, moves] = last;
    const what = {
      marks,
      view,
      size,
      dots: window?.devicePixelRatio ?? 1,
      // The style of it is a pair of colors, as those of the drawing are
      isDark: window?.getComputedStyle(canvas).color === 'rgb(255, 255, 255)',
      moves: moves && still?.matches !== true,
    };
    const done = brush.paint(what, quick);
    if (done === undefined) return false;
    window?.cancelAnimationFrame(frame);
    if (done.moving) frame = window?.requestAnimationFrame(() => void paint(quick)) ?? 0;
    return true;
  };
  const sharpen = (): void => {
    if (!paint(false)) again();
  };

  let isAsked = false;
  const start = async (): Promise<void> => {
    isAsked = true;
    const { brushFor } = await import('../painter/brush');
    const made = await brushFor(canvas, again);
    if (signal.aborted) made?.destroy();
    else if (made !== undefined) {
      brush = made;
      again();
    }
  };
  /** Whether the graphics card is to paint so many things. */
  const isFor = (count: number): boolean => {
    const card = cardOf(page);
    return card === 'real' || (card === 'program' && count > MANY);
  };

  // As when the page was in the background for a while, on a phone
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      // Else it never comes back
      event.preventDefault();
      giveUp();
      again();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      refused = undefined;
      void start();
    },
    { signal },
  );
  // The letters that it has kept are those of another font
  const endFonts = onFonts(() => {
    if (brush === undefined) return;
    giveUp();
    refused = undefined;
    void start();
  });
  // Whatever makes the theme another one, this begins a transition on the canvas (`stage.css`)
  canvas.addEventListener('transitionrun', again, { signal });
  window?.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again, { signal });
  still?.addEventListener('change', again, { signal });
  // On paper the lines and letters of the browser are sharper
  const print = (isBegun: boolean) => (): void => {
    isPrinting = isBegun;
    again();
  };
  window?.addEventListener('beforeprint', print(true), { signal });
  window?.addEventListener('afterprint', print(false), { signal });

  const hide = (): void => {
    window?.cancelAnimationFrame(frame);
    clearTimeout(rest);
    canvas.hidden = true;
  };
  return {
    draw(...asked) {
      last = asked;
      const [marks, view] = asked;
      const isWanted = isFor(marks.length);
      if (isWanted && !isAsked) void start();
      const isDrawn = isWanted && !isPrinting && marks !== refused && brush !== undefined;
      if (isDrawn) {
        const quick = scale !== undefined && scale !== view.scale;
        ({ scale } = view);
        // It is seen first: a hidden one has no color
        canvas.hidden = false;
        clearTimeout(rest);
        if (paint(quick)) {
          if (quick) rest = setTimeout(sharpen, REST);
          return true;
        }
        refused = marks;
      }
      hide();
      return false;
    },
    hide,
    destroy() {
      stop.abort();
      endFonts();
      clearTimeout(rest);
      window?.cancelAnimationFrame(frame);
      giveUp();
      canvas.remove();
    },
  };
}
