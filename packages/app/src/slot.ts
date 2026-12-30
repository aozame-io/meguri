/** The place in the list that belongs to the drawing that is open. */
import type { Diagram } from 'meguri/preact';

import type { Place } from './disk';
import { isToldFile, textFor } from './format';
import { createRecorder, type Recorder, type Told } from './history';
import { pictureOf } from './picture';
import type { Shelf } from './shelf';

type LetGo = () => void;
type Taken = {
  id: string;
  letGo: LetGo | undefined;
  picture?: string | undefined;
  /** It belongs to nothing, and is as good as new until it is changed. */
  isCopy?: boolean;
  /** As it was opened, and when it became so. Its first change puts that into its history. */
  first?: { diagram: Diagram; name: string | undefined; time: number };
};
const countOf = ({ pages }: Diagram): number =>
  pages.reduce((sum, { things }) => sum + things.length, 0);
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
  take: (next?: Taken) => void;
  /** Lets this window have it still, if it is this one. */
  hold: (id: string) => Promise<LetGo | undefined>;
  /** Writes the drawing. One that is `left` gets a new picture, however long that takes. */
  write: (kept: Kept, isLeft: boolean) => Promise<boolean>;
  /** Another state takes the place of this one, which stays in the history. */
  before: (kept: Pick<Kept, 'diagram' | 'name'>) => Promise<void>;
  /** Everything until now is in its history. */
  noted: () => Promise<void>;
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
  let first: Diagram | undefined;
  let recorder: Recorder | undefined;
  const toldOf = (diagram: Diagram, name: string | undefined): Told => ({
    name,
    text: textFor(name ?? untitled, diagram),
  });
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
      isUsed = next !== undefined && next.isCopy !== true;
      took = 0;
      const begin = next?.first;
      first = begin?.diagram;
      recorder = createRecorder(
        shelf.history,
        id,
        begin && {
          read: () => toldOf(begin.diagram, begin.name),
          count: countOf(begin.diagram),
          time: begin.time,
        },
      );
    },
    hold: async (wanted) => (wanted === id ? letGo : undefined) ?? (await shelf.hold(wanted)),
    async write({ diagram, name, place, unsaved }, isLeft) {
      const own = id;
      const isChanged = diagram !== first;
      recorder ??= createRecorder(shelf.history, own);
      const seen = recorder;
      if (letGo === undefined) {
        const held = await shelf.hold(own);
        if (own === id) letGo = held;
        else held?.();
      }
      const start = performance.now();
      if (isLeft || took < QUICK) picture = pictureOf(diagram);
      const isTold = place === undefined || unsaved || isToldFile(name);
      // Of a file that was only opened nothing is written, and a large one takes long to tell
      const told = isTold || isChanged ? toldOf(diagram, name) : undefined;
      const text = isTold ? told?.text : undefined;
      took = performance.now() - start;
      const entry = { id: own, name, used: Date.now(), picture, place, unsaved };
      const isKept = await shelf.write(entry, text);
      // One that was only looked at has no history
      if (isKept && isChanged && told !== undefined) void seen.note(told, countOf(diagram), isLeft);
      return isKept;
    },
    async before({ diagram, name }) {
      recorder ??= createRecorder(shelf.history, id);
      await recorder.before(toldOf(diagram, name));
      first = undefined;
    },
    noted: () => recorder?.done() ?? Promise.resolve(),
    pause: () => Math.max(SOON, 20 * took),
  };
}
