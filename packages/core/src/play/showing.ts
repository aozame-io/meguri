/** Lets the shapes of a page move that is shown to others, from when it is shown. */
import { ticking } from '../canvas/ticks';
import type { Editor } from '../editor/editor';
import type { Page } from '../model';
import { isOver } from '../motion';
import { movingOn } from '../shapes/motions';
import { isStill } from './passing';

/** The time that a page is shown at first. Whoever asked for less motion sees how it ends. */
export const firstTime = (page: Page, view: Window | null): number | undefined =>
  movingOn(page).length === 0 ? undefined : isStill(view) ? Infinity : 0;

export function showing(editor: Editor, view: Window | null) {
  let stop: (() => void) | undefined;
  const destroy = (): void => {
    stop?.();
    stop = undefined;
  };
  return {
    destroy,
    begin(): void {
      destroy();
      const motions = movingOn(editor.drawn()).flatMap(({ motion }) => motion ?? []);
      const first = firstTime(editor.drawn(), view);
      if (first !== editor.state().time) editor.set({ time: first });
      if (view === null || first !== 0) return;
      stop = ticking(view, (time) => {
        editor.set({ time });
        return !isOver(motions, time);
      });
    },
  };
}
