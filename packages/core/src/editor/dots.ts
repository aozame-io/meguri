/** The things as they are in dots, one for each pixel of a picture as large as they are: what an export would show, enlarged. */
import { mark, svgText, type Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { drawnOn } from '../draw/raster';

type Asked = { readonly marks: readonly Mark[]; readonly view: View; readonly size: Size };
type Area = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** Whole units, so that no dot moves within its place when the sheet does. */
function areaOf({ view: { x, y, scale }, size }: Asked): Area {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  return {
    x: left,
    y: top,
    width: Math.ceil(x + size.width / scale) - left,
    height: Math.ceil(y + size.height / scale) - top,
  };
}

export type Dots = {
  /** `false` until there is a picture. */
  draw: (asked: Asked) => boolean;
  hide: () => void;
  destroy: () => void;
};

/** `again`: there is another picture now. `before`: what lies over it. */
export function createDots(host: HTMLElement, before: Node, again: () => void): Dots {
  const page = host.ownerDocument;
  const room = page.createElement('div');
  room.className = 'meguri-drawn meguri-dots';
  room.ariaHidden = 'true';
  room.hidden = true;
  before.parentNode?.insertBefore(room, before);
  let shown: Area | undefined;
  let made: { marks: readonly Mark[]; area: string; isDark: boolean } | undefined;
  let next: Asked | undefined;
  let isBusy = false;

  const isWanted = (): boolean => next !== undefined;
  const make = async (): Promise<void> => {
    if (isBusy || next === undefined) return;
    const { marks } = next;
    const area = areaOf(next);
    const isDark = page.defaultView?.getComputedStyle(room).color === 'rgb(255, 255, 255)';
    const { x, y, width, height } = area;
    const viewBox = [x, y, width, height].join(' ');
    if (made?.marks === marks && made.area === viewBox && made.isDark === isDark) return;
    made = { marks, area: viewBox, isDark };
    isBusy = true;
    const style = `color-scheme:${isDark ? 'dark' : 'light'}`;
    const xmlns = 'http://www.w3.org/2000/svg';
    const svg = svgText(mark('svg', { xmlns, width, height, viewBox, style }, marks));
    const drawn = await drawnOn(svg, 1).catch(() => undefined);
    isBusy = false;
    if (drawn !== undefined && isWanted()) {
      room.replaceChildren(drawn.canvas);
      shown = area;
      again();
    }
    void make();
  };
  const hide = (): void => {
    [next, made, shown] = [undefined, undefined, undefined];
    room.hidden = true;
  };
  return {
    draw(asked) {
      next = asked;
      // It is seen first: a hidden one has no color
      room.hidden = false;
      void make();
      const canvas = room.firstElementChild;
      if (shown === undefined || !(canvas instanceof HTMLCanvasElement)) return false;
      const { x, y, scale } = asked.view;
      // Until there is the next one, the last goes along with the sheet
      canvas.style.transform = `translate(${String((shown.x - x) * scale)}px, ${String((shown.y - y) * scale)}px) scale(${String(scale)})`;
      return true;
    },
    hide,
    destroy() {
      hide();
      room.remove();
    },
  };
}
