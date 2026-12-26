/** The pictures that the screen shows, one at a time, for tests of what moves. */
import { spyOn } from 'bun:test';

export type Frames = {
  /** Lets so much time go by, in pictures of 10 milliseconds. */
  readonly go: (time: number) => void;
  /** How many wait for the next picture. */
  readonly waiting: () => number;
  readonly restore: () => void;
};
export function framesByHand(): Frames {
  let [now, last] = [1000, 0];
  let asked = new Map<number, FrameRequestCallback>();
  const asking = spyOn(globalThis.window, 'requestAnimationFrame').mockImplementation((run) => {
    last += 1;
    asked.set(last, run);
    return last;
  });
  const stopping = spyOn(globalThis.window, 'cancelAnimationFrame').mockImplementation((id) => {
    asked.delete(id);
  });
  const picture = (): void => {
    const runs = [...asked.values()];
    asked = new Map();
    runs.forEach((run) => {
      run(now);
    });
  };
  return {
    go(time) {
      picture();
      Array.from({ length: time / 10 }).forEach(() => {
        now += 10;
        picture();
      });
    },
    waiting: () => asked.size,
    restore() {
      asking.mockRestore();
      stopping.mockRestore();
    },
  };
}
