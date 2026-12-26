import { sideOf, type Passage, type PassageEase, type PassageSide } from '../passage';
/** The motion from one screen to the next. */
import type { Morph } from './morphing';

const WAYS: Readonly<Record<PassageSide, readonly [number, number]>> = {
  right: [1, 0],
  left: [-1, 0],
  top: [0, -1],
  bottom: [0, 1],
};
const EASES: Readonly<Record<PassageEase, string>> = {
  out: 'ease-out',
  in: 'ease-in',
  both: 'ease-in-out',
  even: 'linear',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};
type Passing = {
  readonly host: HTMLElement;
  readonly passage: Passage;
  /** From the screen that came to the one before it. */
  readonly isBack: boolean;
  readonly come: readonly HTMLElement[];
  readonly gone: readonly HTMLElement[];
  /** What lies between a screen and one that is laid over it, coming or going. */
  readonly shades: readonly HTMLElement[];
  /** For `morph`: draws a part of the way over both screens. Without it, they fade into each other. */
  readonly morph?: Morph | undefined;
};

export const isStill = (view: Window | null): boolean =>
  view === null || view.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves them, and calls `done` when they stand still: at once where nothing is to move. Gives what ends it early. */
export function pass(
  { host, passage, isBack, shades, morph, ...frames }: Passing,
  done: () => void,
): () => void {
  const { as, side, time, ease = 'out' } = passage;
  // What is drawn on the way stands for the lowest ones
  const lowest = morph === undefined ? 0 : 1;
  const [come, gone] = [frames.come.slice(lowest), frames.gone.slice(lowest)];
  // What has no animations shows the last screen at once
  if (time === 0 || !('animate' in host) || isStill(host.ownerDocument.defaultView)) {
    morph?.remove();
    done();
    return done;
  }
  const timing = { duration: time, easing: EASES[ease] };
  const running: Animation[] = [];
  const move = (all: readonly HTMLElement[], keyframes: PropertyIndexedKeyframes): void => {
    // What goes away stays away until it is taken out; the others end where they stand
    const fill = all === come || (all === shades && !isBack) ? 'none' : 'forwards';
    all.forEach((element) => {
      running.push(element.animate(keyframes, { ...timing, fill }));
    });
  };
  const seen = ['0', '1'];
  const unseen = ['1', '0'];
  const [across, down] = WAYS[sideOf(passage)];
  const away = (by: number): string =>
    `${String(across * by * host.clientWidth)}px ${String(down * by * host.clientHeight)}px`;
  const [here, there, beyond] = ['0px 0px', away(1), away(-1)];
  // Going back, the one that came is the one that goes
  const [top, under] = isBack ? [gone, come] : [come, gone];
  if (morph !== undefined) running.push(morph.element.animate({}, timing));
  const isCrossing = as === 'fade' || as === 'swap' || as === 'morph';
  const isFading = isCrossing || (as === 'over' && (side === undefined || side === 'under'));
  if (isFading) move(top, { opacity: isBack ? unseen : seen });
  else move(top, { translate: isBack ? [here, there] : [there, here] });
  if (isCrossing) move(under, { opacity: isBack ? seen : unseen });
  if (as === 'push') move(under, { translate: isBack ? [beyond, here] : [here, beyond] });
  move(shades, { opacity: isBack ? unseen : seen });

  let isDone = false;
  const end = (): void => {
    if (isDone) return;
    isDone = true;
    morph?.remove();
    done();
    running.forEach((animation) => {
      animation.finish();
    });
  };
  const [first] = running;
  if (first === undefined) end();
  else {
    first.addEventListener('finish', end);
    const step = (): void => {
      if (isDone || morph === undefined) return;
      // The clock of the browser has the easing in it already
      morph.draw(first.effect?.getComputedTiming().progress ?? 1);
      host.ownerDocument.defaultView?.requestAnimationFrame(step);
    };
    step();
  }
  return end;
}
