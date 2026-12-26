/** What was made of the stories the last time, as it stands in the file, and how it is found again. */
import { entriesIn, entryIn, textIn, textsIn, type Entry } from './json';
import type { PlayedScreen } from './plays';

const PLAYS = 'x-plays';

/** A screen as it was made here. */
export type MadeScreen = {
  readonly id: string;
  readonly label: string;
  readonly story: string;
  readonly scenarios: readonly string[];
  readonly ways: readonly string[];
  readonly look: string;
  readonly ends: readonly string[];
  readonly steps: readonly string[];
  /** The stories no longer pass it, and it is there only for what hangs on it. */
  readonly isOut?: boolean | undefined;
  /** The stories no longer pass it, and it is not there. This is how it was, should it come back. */
  readonly gone?: Entry | undefined;
};
export type MadeMove = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly scenarios: readonly string[];
};

const screenFrom = (from: Entry): MadeScreen => ({
  id: textIn(from, 'id'),
  label: textIn(from, 'label'),
  story: textIn(from, 'story'),
  scenarios: textsIn(from, 'scenarios'),
  ways: textsIn(from, 'ways'),
  look: textIn(from, 'look'),
  ends: textsIn(from, 'ends'),
  steps: textsIn(from, 'steps'),
  ...(from['isOut'] === true ? { isOut: true } : {}),
  ...(from['gone'] === undefined ? {} : { gone: entryIn(from, 'gone') }),
});
const moveFrom = (from: Entry): MadeMove => ({
  id: textIn(from, 'id'),
  from: textIn(from, 'from'),
  to: textIn(from, 'to'),
  label: textIn(from, 'label'),
  scenarios: textsIn(from, 'scenarios'),
});

export type Made = { readonly screens: readonly MadeScreen[]; readonly moves: readonly MadeMove[] };
export const madeIn = (file: Entry): Made => {
  const made = entryIn(file, PLAYS);
  return {
    screens: entriesIn(made, 'screens').map(screenFrom),
    moves: entriesIn(made, 'moves').map(moveFrom),
  };
};
export const withMade = (file: Entry, made: Made): Entry => ({ ...file, [PLAYS]: made });

/** For each of `now` the one of `before` that it is, by the first test that finds one. None is found twice. */
export function matched<Now, Then>(
  now: readonly Now[],
  before: readonly Then[],
  tests: readonly ((one: Now, other: Then) => boolean)[],
): Map<Now, Then> {
  const found = new Map<Now, Then>();
  const left = new Set(before);
  tests.forEach((isIt) => {
    now.forEach((one) => {
      if (found.has(one)) return;
      const other = [...left].find((candidate) => isIt(one, candidate));
      if (other === undefined) return;
      found.set(one, other);
      left.delete(other);
    });
  });
  return found;
}
const shares = (a: readonly string[], b: readonly string[]): boolean =>
  a.some((one) => b.includes(one));

/** The same steps lead there; or it looks the same; or it has the same place in the same story. */
export const SCREEN_TESTS = [
  ({ marks }: PlayedScreen, made: MadeScreen) => shares(marks.ways, made.ways),
  ({ marks }: PlayedScreen, made: MadeScreen) => marks.look === made.look,
  ({ marks }: PlayedScreen, made: MadeScreen) => shares(marks.ends, made.ends),
  ({ marks }: PlayedScreen, made: MadeScreen) => shares(marks.steps, made.steps),
];
