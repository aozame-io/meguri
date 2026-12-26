/** What is asked of the order in which the things of a slide come up. */
import { type Entrance, ENTRANCES } from '../entrance';
import type { Page, Thing } from '../model';
import type { Editor } from './editor';

type As = Entrance['as'];
/** The things that say themselves when they come, by their turns. */
function turnsOn(page: Page): Thing[][] {
  const found = new Map<number, Thing[]>();
  page.things.forEach((thing) => {
    const { enters } = thing;
    if (enters === undefined) return;
    const together = found.get(enters.turn);
    if (together === undefined) found.set(enters.turn, [thing]);
    else together.push(thing);
  });
  return [...found].toSorted(([a], [b]) => a - b).map(([, things]) => things);
}
/** The page with its turns in that order, by the ids of the things. How each comes stays, or is what `as` says. */
function inTurns(page: Page, turns: readonly (readonly string[])[], as = new Map<string, As>()) {
  const places = new Map(
    turns
      .filter((ids) => ids.length > 0)
      .flatMap((ids, i) => ids.map((id): [string, number] => [id, i + 1])),
  );
  const things = page.things.map((thing): Thing => {
    const { id, enters } = thing;
    const turn = places.get(id);
    const how = as.get(id) ?? enters?.as ?? ENTRANCES[0];
    if (turn === enters?.turn && how === (enters?.as ?? how)) return thing;
    return { ...thing, enters: turn === undefined ? undefined : { turn, as: how } };
  });
  return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
}

/** When the chosen things come. */
export type EnteringState = {
  /** `none`: they are there from the beginning. Left out, they do not come in the same way. */
  readonly as: As | 'none' | undefined;
  /** Which turn it is, counted from 1, and how many there are. */
  readonly turn: number | undefined;
  readonly turns: number;
  /** Whether others come at the same time. */
  readonly together: boolean;
};

export function enteringCommands(editor: Editor) {
  const chosen = (): Thing[] => editor.chosen().filter(({ kind }) => kind !== 'layer');
  const now = () => {
    const things = chosen();
    const ids = new Set(things.map(({ id }) => id));
    const turns = turnsOn(editor.page()).map((some) => some.map(({ id }) => id));
    return { things, ids, turns, at: turns.findIndex((some) => some.some((id) => ids.has(id))) };
  };
  return {
    /** Nothing where no things come up: on a page that is no slide, or with nothing chosen. */
    entering(): EnteringState | undefined {
      const { things, ids, turns, at } = now();
      if (editor.page().slide === undefined || things.length === 0) return undefined;
      const ways = new Set(things.map(({ enters }) => enters?.as ?? 'none'));
      const [as] = ways;
      return {
        as: ways.size === 1 ? as : undefined,
        turn: at === -1 ? undefined : at + 1,
        turns: turns.length,
        together: turns[at]?.some((id) => !ids.has(id)) ?? false,
      };
    },
    /** All turns of the slide, for a list of them. */
    turns: (): Thing[][] => (editor.page().slide === undefined ? [] : turnsOn(editor.page())),
    /** Lets the chosen things come up like this, after all others; or be there from the beginning. */
    enter(as: As | undefined): void {
      const { things, ids, turns } = now();
      const others = turns.map((some) => some.filter((id) => as !== undefined || !ids.has(id)));
      const fresh = as === undefined ? [] : things.filter(({ enters }) => enters === undefined);
      const ways = new Map(as === undefined ? [] : [...ids].map((id) => [id, as] as const));
      editor.edit((page) => inTurns(page, [...others, fresh.map(({ id }) => id)], ways));
    },
    /** Changes places with the turn before, or after. */
    enterEarlier(by: 1 | -1): void {
      const { turns, at } = now();
      const [own, other] = [turns[at], turns[at - by]];
      if (own === undefined || other === undefined) return;
      editor.edit((page) => inTurns(page, turns.with(at, other).with(at - by, own)));
    },
    /** Lets the chosen things come with those before them, or in a turn of their own after those they came with. */
    enterTogether(on: boolean): void {
      const { ids, turns, at } = now();
      const own = turns.flat().filter((id) => ids.has(id));
      if (own.length === 0 || (on && at === 0)) return;
      const others = turns.map((some) => some.filter((id) => !ids.has(id)));
      const next = on
        ? others.with(at - 1, [...(others[at - 1] ?? []), ...own])
        : others.toSpliced(at + 1, 0, own);
      editor.edit((page) => inTurns(page, next));
    },
  };
}
