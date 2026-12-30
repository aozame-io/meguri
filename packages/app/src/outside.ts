/**
 * Another program changes the file of the drawing that is open, such as an AI that works in the same folder. What it did comes
 * into the drawing by itself, and what the reader has not saved yet stays.
 */
import { mergedWith, readDiagram, withTold, type Diagram } from 'meguri/preact';

import { changedElsewhere, readHandle, type Place } from './disk';
import { formOf, isToldFile, readAs } from './format';
import type { State } from './sessionState';

/** What came from outside. `both`: some things were changed here too, and stayed as they are here. */
export type Outside = 'taken' | 'both';

/** Nothing came from outside. */
export const UNTOUCHED = { outside: undefined, before: undefined, reviews: false } as const;

type Open = {
  /** `saved` is the drawing as the file had it last. */
  current: () => { now: Diagram; saved: Diagram; place: Place | undefined; state: State };
  /** The file as it is now goes into the history. */
  note: (theirs: Diagram) => Promise<void>;
  put: (now: Diagram, saved: Diagram, place: Place, outside: Outside) => Promise<void>;
};

async function theirsIn(file: File, name: string, saved: Diagram): Promise<Diagram> {
  // Its text has no ids: they are those of the drawing that it had made before
  if (isToldFile(name)) return withTold(saved, await file.text());
  return readDiagram(file, readAs(name));
}

export const outsideOf = ({ current, note, put }: Open) => ({
  async look(): Promise<void> {
    const { now, saved, place, state } = current();
    if (place === undefined || state.question !== undefined || state.over !== undefined) return;
    if (!(await changedElsewhere(place))) return;
    try {
      const { file, name, place: next } = await readHandle(place.handle);
      // In a text or a table nothing has an id, so what was changed here cannot be found in it. Saving asks
      const isBare = formOf(name) === 'md' || formOf(name) === 'csv';
      if (next === undefined || (isBare && now !== saved)) return;
      const theirs = await theirsIn(file, name, saved);
      const { diagram, both } =
        now === saved ? { diagram: theirs, both: [] } : mergedWith(saved, now, theirs);
      if (both.length > 0) await note(theirs);
      const since = current();
      // The reader went on in the meantime: the next look has it
      if (since.now !== now || since.place !== place) return;
      await put(diagram, theirs, next, both.length > 0 ? 'both' : 'taken');
    } catch {
      // It is written just now, or is no drawing at the moment
    }
  },
});

const OFTEN = 1500;
/** Looks again and again while the app is in sight, but not while something is dragged. */
export function watchOutside(look: () => Promise<void>): void {
  let isHeld = false;
  let isLooking = false;
  const hold = (next: boolean) => (): void => {
    isHeld = next;
  };
  addEventListener('pointerdown', hold(true), true);
  ['pointerup', 'pointercancel', 'blur'].forEach((name) => {
    addEventListener(name, hold(false), true);
  });
  const again = async (): Promise<void> => {
    if (isHeld || isLooking || document.visibilityState === 'hidden') return;
    isLooking = true;
    await look();
    isLooking = false;
  };
  setInterval(() => void again(), OFTEN);
  addEventListener('focus', () => void again());
}
