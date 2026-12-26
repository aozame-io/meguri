/** Brings up the things of a slide, one turn after the other. */
import type { Editor } from '../editor/editor';
import { comingOn, ENTRANCE_TIME, turnsIn } from '../entrance';
import type { Page } from '../model';

export type Turns = {
  /** How many turns of the page have come. */
  readonly done: () => number;
  /** How many there are. */
  readonly all: () => number;
  /** The next turn comes, or the last one goes again. `false` when there is none. */
  readonly step: (by: 1 | -1) => boolean;
  /** Once for a page that is shown now: with nothing on it yet, or with everything. */
  readonly begin: (isWhole: boolean) => void;
  readonly destroy: () => void;
};

/** Slower at the end, as something that comes to rest. */
const eased = (share: number): number => 1 - (1 - share) ** 3;

export function createTurns(editor: Editor, view: Window | null): Turns {
  let page: Page | undefined;
  let coming: ReturnType<typeof comingOn> = new Map();
  let done = 0;
  let frame = 0;
  const rest = (): void => {
    view?.cancelAnimationFrame(frame);
    if (editor.state().arriving !== undefined) editor.set({ arriving: undefined });
  };
  /** What a link has shown or hidden besides stays so. */
  const show = (change: (turn: number) => boolean | undefined): void => {
    const veils = new Map(editor.state().veils);
    const hidden = new Set(editor.page().things.flatMap((one) => (one.hidden ? [one.id] : [])));
    coming.forEach(({ turn }, id) => {
      const isHidden = change(turn);
      if (isHidden !== undefined && !hidden.has(id))
        veils.set(id, { ...veils.get(id), hidden: isHidden });
    });
    if (coming.size > 0) editor.set({ veils });
  };
  const begin = (isWhole: boolean): void => {
    if (page === editor.page()) return;
    rest();
    page = editor.page();
    coming = comingOn(page);
    done = isWhole ? turnsIn(coming) : 0;
    show(() => !isWhole);
  };
  const all = (): number => {
    // A link may have led to another page
    begin(false);
    return turnsIn(coming);
  };
  const move = (turn: number): void => {
    const things = new Map(
      [...coming].flatMap(([id, one]) => (one.turn === turn ? [[id, one.as] as const] : [])),
    );
    const isStill =
      view === null ||
      view.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      [...things.values()].every((as) => as === 'once');
    if (isStill) return;
    let from: number | undefined;
    const next = (now: number): void => {
      from ??= now;
      const share = (now - from) / ENTRANCE_TIME;
      if (share >= 1) {
        editor.set({ arriving: undefined });
        return;
      }
      editor.set({ arriving: { things, share: eased(share) } });
      frame = view.requestAnimationFrame(next);
    };
    editor.set({ arriving: { things, share: 0 } });
    frame = view.requestAnimationFrame(next);
  };
  return {
    done() {
      begin(false);
      return done;
    },
    all,
    step(by) {
      const count = all();
      if (by === 1 ? done >= count : done === 0) return false;
      rest();
      const turn = by === 1 ? done + 1 : done;
      done += by;
      // First as it begins, so that it is not seen whole for a moment
      if (by === 1) move(turn);
      show((one) => (one === turn ? by === -1 : undefined));
      return true;
    },
    begin,
    destroy: rest,
  };
}
