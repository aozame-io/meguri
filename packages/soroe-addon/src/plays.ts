/** What play functions do, as screens and moves: a screen for each look of the page, and a move for what led there. */
import type { Look } from './look';

/** The page before the first interaction, or after one. */
export type Stop = {
  /** How many interactions have run. */
  readonly until: number;
  /** The label of the last one, as in the Interactions panel (`userEvent.click(<button>)`). */
  readonly label: string;
  readonly look: Look;
  /** What it did, in the words on the page. */
  readonly words: readonly string[];
};
export type Play = { readonly id: string; readonly name: string; readonly stops: readonly Stop[] };

export type PlayedScreen = {
  readonly label: string;
  /** The story that shows it first, and after how many interactions. */
  readonly story: string;
  readonly until: number;
  /** The ids of the stories that pass it. */
  readonly scenarios: readonly string[];
  /** What it is found by again when the stories have changed: the surest first. */
  readonly marks: Marks;
};
/** `ways`: what was done until there. `ends`: the stories that end there. `steps`: which screen of a story it is. */
type Marks = {
  readonly ways: readonly string[];
  readonly look: string;
  readonly ends: readonly string[];
  readonly steps: readonly string[];
};
/** `from` and `to` are places in the list of the screens. */
type PlayedMove = {
  readonly from: number;
  readonly to: number;
  readonly label: string;
  readonly scenarios: readonly string[];
};
export type Played = {
  readonly screens: readonly PlayedScreen[];
  readonly moves: readonly PlayedMove[];
  readonly scenarios: readonly { readonly id: string; readonly label: string }[];
};
export type PlayWords = { readonly start: string; readonly screen: (n: number) => string };

const ACTION = /^(?:userEvent|fireEvent)\.(?<name>\w+)|^(?<own>type)\(/u;

/** An action, and the page once what waits for its result (`findBy…`, `expect`) has passed. */
type Part = { words: string[]; until: number; look: Look };

const isSame = (a: Look, b: Look): boolean => a.page === b.page && a.fields === b.fields;

/** Joins what follows an action to it; the first part is the page before the first action. */
function partsOf(stops: readonly Stop[]): Part[] {
  const parts: Part[] = [];
  stops.forEach(({ label, look, until, words }) => {
    const action = ACTION.exec(label)?.groups;
    const last = parts.at(-1);
    if (last === undefined || action !== undefined) {
      const isNamed = words.length > 0 || action === undefined;
      const said = isNamed ? [...words] : [action['name'] ?? action['own'] ?? ''];
      parts.push({ words: said, until, look });
      return;
    }
    last.words.push(...words);
    // The first moment with this look: later ones only wait or check
    if (!isSame(last.look, look)) Object.assign(last, { look, until });
  });
  return parts;
}

/** A short name for a text, which is the same each time (FNV-1a, twice for 64 bits). */
function shortOf(text: string): string {
  const hashed = (seed: number): string => {
    let hash = seed;
    new TextEncoder().encode(text).forEach((byte) => {
      hash = Math.imul(hash ^ byte, 0x01_00_01_93);
    });
    return (hash >>> 0).toString(36);
  };
  return `${hashed(0x81_1c_9d_c5)}${hashed(0x9e_37_79_b9)}`;
}

type Growing = {
  label: string;
  isNamed: boolean;
  story: string;
  until: number;
  scenarios: string[];
  ways: string[];
  ends: string[];
  steps: string[];
  look: string;
};
const addOnce = (list: string[], text: string): void => {
  if (!list.includes(text)) list.push(text);
};

/** The words on a line. What was done several times in a row stands there once: `↓ ×3`. */
function labelOf(said: readonly string[]): string {
  const runs: { words: string; times: number }[] = [];
  said.forEach((words, i) => {
    // A field that is emptied, to be filled in anew
    if (words.endsWith(': ') && said[i + 1]?.startsWith(words) === true) return;
    const last = runs.at(-1);
    if (last?.words === words) last.times += 1;
    else runs.push({ words, times: 1 });
  });
  return runs
    .map(({ words, times }) => (times === 1 ? words : `${words} ×${String(times)}`))
    .join(', ');
}

/** `undefined` when the play functions change nothing on the page. */
export function playedOf(plays: readonly Play[], words: PlayWords): Played | undefined {
  const screens = new Map<string, Growing>();
  const moves = new Map<string, PlayedMove & { scenarios: string[] }>();
  const numberOf = (screen: Growing): number => [...screens.values()].indexOf(screen);

  plays.forEach((play) => {
    const [first, ...parts] = partsOf(play.stops);
    if (first === undefined) return;
    const done: string[] = [play.id];
    let count = 0;
    const screenOf = ({ look, until }: Part): Growing => {
      const key = `${look.page}\n\n${look.fields}`;
      const screen = screens.get(key) ?? {
        label: words.screen(screens.size + 1),
        isNamed: false,
        story: play.id,
        until,
        scenarios: [],
        ways: [],
        ends: [],
        steps: [],
        look: shortOf(key),
      };
      screens.set(key, screen);
      count += 1;
      addOnce(screen.scenarios, play.id);
      addOnce(screen.ways, shortOf(done.join('\n')));
      addOnce(screen.steps, `${play.id} ${String(count)}`);
      return screen;
    };

    let at = first;
    let from = screenOf(first);
    if (!from.isNamed) Object.assign(from, { label: words.start, isNamed: true });
    let said: string[] = [];
    parts.forEach((part, i) => {
      said.push(...part.words);
      const isLast = i === parts.length - 1;
      // Filling in a field makes no new screen, unless the page answers or the play ends there
      if (isLast ? isSame(part.look, at.look) : part.look.page === at.look.page) return;
      done.push(...said);
      const to = screenOf(part);
      const label = labelOf(said);
      const ends = { from: numberOf(from), to: numberOf(to) };
      const key = [ends.from, ends.to, label].join('\n');
      const move = moves.get(key) ?? { ...ends, label, scenarios: [] };
      moves.set(key, move);
      addOnce(move.scenarios, play.id);
      [at, from, said] = [part, to, []];
    });
    addOnce(from.ends, play.id);
    // A story is named after what it ends with
    if (!from.isNamed) Object.assign(from, { label: play.name, isNamed: true });
  });

  if (moves.size === 0) return undefined;
  // With one story, there is nothing to choose from
  const passing = (scenarios: readonly string[]): readonly string[] =>
    plays.length < 2 ? [] : scenarios;
  return {
    screens: [...screens.values()].map(
      ({ label, story, until, scenarios, look, ways, ends, steps }) => ({
        label,
        story,
        until,
        scenarios: passing(scenarios),
        marks: { ways, look, ends, steps },
      }),
    ),
    moves: Array.from(moves.values(), (move) => ({
      ...move,
      scenarios: passing(move.scenarios),
    })),
    scenarios: plays.length < 2 ? [] : plays.map(({ id, name }) => ({ id, label: name })),
  };
}
