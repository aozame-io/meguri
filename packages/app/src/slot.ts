/** The place in the list that belongs to the drawing that is open. */
import type { Diagram } from 'meguri/preact';

import type { Place } from './disk';
import { textFor } from './format';
import { pictureOf } from './picture';
import type { Shelf } from './shelf';

type LetGo = () => void;
type Kept = {
  readonly diagram: Diagram;
  readonly name: string | undefined;
  readonly place: Place | undefined;
  readonly unsaved: boolean;
};
export type Slot = {
  /** Its id. Every drawing has one, also before it is in the list. */
  id: () => string;
  /** Whether there is something in it: a new drawing comes into the list with its first change. */
  isUsed: () => boolean;
  use: () => void;
  /** Takes the place of another drawing, or without one a new place. It lets go of the one it had. */
  take: (next?: { id: string; letGo: LetGo | undefined; picture?: string | undefined }) => void;
  /** Lets this window have it still, if it is this one. */
  hold: (id: string) => Promise<LetGo | undefined>;
  /** Writes the drawing. One that is `left` gets a new picture, however long that takes. */
  write: (kept: Kept, isLeft: boolean) => Promise<boolean>;
  /** So many milliseconds after an edit it is written, when no other comes before. */
  pause: () => number;
};

const SOON = 800;
/** A drawing whose picture takes longer than this gets a new one only when it is left. */
const QUICK = 20;

export function createSlot(shelf: Shelf, untitled: string): Slot {
  let id: string = crypto.randomUUID();
  let letGo: LetGo | undefined;
  let isUsed = false;
  let picture: string | undefined;
  let took = 0;
  return {
    id: () => id,
    isUsed: () => isUsed,
    use() {
      isUsed = true;
    },
    take(next) {
      if (next?.id !== id) letGo?.();
      id = next?.id ?? crypto.randomUUID();
      ({ letGo, picture } = { picture: undefined, letGo: undefined, ...next });
      isUsed = next !== undefined;
      took = 0;
    },
    hold: async (wanted) => (wanted === id ? letGo : undefined) ?? (await shelf.hold(wanted)),
    async write({ diagram, name, place, unsaved }, isLeft) {
      const own = id;
      if (letGo === undefined) {
        const held = await shelf.hold(own);
        if (own === id) letGo = held;
        else held?.();
      }
      const start = performance.now();
      if (isLeft || took < QUICK) picture = pictureOf(diagram);
      const text = place === undefined || unsaved ? textFor(name ?? untitled, diagram) : undefined;
      took = performance.now() - start;
      const entry = { id: own, name, used: Date.now(), picture, place, unsaved };
      return shelf.write(entry, text);
    },
    pause: () => Math.max(SOON, 20 * took),
  };
}
