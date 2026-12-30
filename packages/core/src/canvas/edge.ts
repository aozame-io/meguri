/** At the edge of the sight the sheet comes along with a drag, for as long as the pointer is there. */
import type { ScreenPoint } from './geometry';
import type { Drag, Pressed } from './gestures';

/** So near the edge, in pixels, and by so many pixels in a millisecond at most. */
const [EDGE, FASTEST] = [32, 1.2];

const over = (inset: number, begun: number): number =>
  inset >= Math.min(EDGE, begun) ? 0 : Math.min(1, (EDGE - inset) / EDGE);
/** How fast the sheet goes along one axis. Where the drag began beside the edge, only further out than that. */
const hurry = (at: number, from: number, size: number): number =>
  // Without a size nothing is laid out yet
  size === 0 ? 0 : (over(at, from) - over(size - at, size - from)) * FASTEST;

type Going = {
  /** The drag, once it moves, while there is one that the sheet comes along with. */
  held: () => { drag: Drag; from: ScreenPoint; last?: Pressed } | undefined;
  push: (by: ScreenPoint) => void;
};

export function goingOn(element: HTMLElement, { held, push }: Going) {
  const window = element.ownerDocument.defaultView;
  let frame: number | undefined;
  const stay = (): void => {
    if (frame !== undefined) window?.cancelAnimationFrame(frame);
    frame = undefined;
  };
  const go = (before?: number): void => {
    const { drag, from, last } = held() ?? {};
    if (from === undefined || last === undefined || window === null) return;
    const speed = {
      x: hurry(last.at.x, from.x, element.clientWidth),
      y: hurry(last.at.y, from.y, element.clientHeight),
    };
    if (speed.x === 0 && speed.y === 0) {
      stay();
      return;
    }
    if (frame !== undefined) return;
    frame = window.requestAnimationFrame((now) => {
      frame = undefined;
      // The pointer may have gone on since
      const still = held();
      if (still?.last === undefined || still.drag !== drag) return;
      // A page that was busy goes no further than one that was not
      const time = Math.min(50, now - (before ?? now));
      push({ x: speed.x * time, y: speed.y * time });
      still.drag.move(still.last);
      go(now);
    });
  };
  return { go: () => go(), stay };
}
