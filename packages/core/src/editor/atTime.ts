/** The page in the middle of its motions, and the edits of it there. */
import type { Page } from '../model';
import { drawnFrom, pageAt } from '../shapes/motions';
import type { EditorState } from './editorState';

type Now = () => Pick<EditorState, 'fixed' | 'records' | 'time'>;
/** `drawn` gives the page as it is drawn. */
export function createTimes(drawn: () => Page, now: Now) {
  let last: { readonly of: Page; readonly time: number; readonly shown: Page } | undefined;
  /** A page as it is at the time that is shown. */
  const timed = (of: Page): Page => {
    const { time } = now();
    if (time === undefined) return of;
    if (last?.of !== of || last.time !== time) last = { of, time, shown: pageAt(of, time) };
    return last.shown;
  };
  /** The page that is worked on. Whoever only looks has it as it is drawn, and sees `timed`. */
  const page = (): Page => (now().fixed ? drawn() : timed(drawn()));
  return {
    timed,
    page,
    /** What an edit of that page makes of the page as it is drawn. */
    changed: (change: (page: Page) => Page): Page => {
      const { time, records } = now();
      if (time === undefined) return change(drawn());
      const seen = page();
      return drawnFrom({ drawn: drawn(), seen, time, next: change(seen), records });
    },
  };
}
