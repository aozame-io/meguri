/** Lets the shapes on the screens that are seen move by themselves, each screen from when it came. */
import type { ThingId } from '../brands';
import { ticking } from '../canvas/ticks';
import type { Page } from '../model';
import { isOver } from '../motion';
import { movingOn, pageBy, type Mover } from '../shapes/motions';
import { isStill } from './passing';

type MotionTools = {
  /** The page as it is drawn now. */
  readonly page: () => Page;
  /** The screens that are seen, from the back to the front. */
  readonly screens: () => readonly { readonly id: ThingId }[];
  /** The ids of what stands on a screen. */
  readonly inside: (screen: ThingId) => readonly string[];
  /** Something is somewhere else than before. */
  readonly draw: () => void;
};

export function createMotions(view: Window | null, { page, screens, inside, draw }: MotionTools) {
  const calm = isStill(view);
  /** How long the clock has gone on, and what it said when each screen came. */
  let clock = 0;
  const came = new WeakMap<object, number>();
  let homes: ReadonlyMap<string, object> = new Map();
  let stop: (() => void) | undefined;
  /** Nothing for what is not seen. A screen itself stays where it is: it is the paper of the others. */
  const timeOf = ({ id }: Mover): number | undefined => {
    const screen = homes.get(id);
    if (screen === undefined) return undefined;
    // Whoever asked for less motion sees how it ends
    if (calm) return Infinity;
    return clock - (came.get(screen) ?? clock);
  };
  const rest = (): void => {
    stop?.();
    stop = undefined;
  };
  const isDone = (): boolean =>
    movingOn(page()).every(
      (shape) =>
        shape.motion === undefined ||
        isOver([shape.motion], timeOf(shape) ?? Infinity) ||
        !homes.has(shape.id),
    );
  return {
    /** The page with everything where it is by now. */
    moved: (): Page => pageBy(page(), timeOf),
    /** Other screens are seen, or others are on one. Those that came stand at their beginning until `begin`. */
    look(): void {
      homes = new Map(
        screens().flatMap((screen) => inside(screen.id).map((id) => [id, screen] as const)),
      );
    },
    /** Starts the clock of the screens that have none yet, once they stand still. */
    begin(): void {
      rest();
      screens().forEach((screen) => {
        if (!came.has(screen)) came.set(screen, clock);
      });
      if (calm || view === null || isDone()) return;
      const from = clock;
      stop = ticking(view, (gone) => {
        clock = from + gone;
        draw();
        return !isDone();
      });
    },
    destroy: rest,
  };
}
