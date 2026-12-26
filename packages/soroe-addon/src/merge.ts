/**
 * Puts what the stories do now into the file that somebody has worked in. What they moved, wrote or added stays; what
 * the stories say is brought up to date. The file is a flow as `*.flow.json` is one. Beside it, under `x-plays`, stands
 * what was made here, so that the next time tells what somebody has changed or deleted.
 */
import { entriesIn, entryIn, textIn, type Entry } from './json';
import {
  madeIn,
  matched,
  SCREEN_TESTS,
  withMade,
  type Made,
  type MadeMove,
  type MadeScreen,
} from './made';
import {
  boxIn,
  freePlace,
  isIn,
  OWN,
  withBox,
  withoutBox,
  type Box,
  type Size,
} from './madePlaces';
import { edgeAgain, entryOf, newEdge, newNode, nodeAgain, nodeOut } from './madeThings';
import type { Played } from './plays';
import { nameFor } from './storyName';

const SIZE = 'x-screen';

export type About = {
  readonly title: string;
  readonly size: Size;
  /** Said in a screen that the stories no longer pass, while something of somebody's hangs on it. */
  readonly out: string;
};
export type Before = {
  readonly file: Entry;
  /** Where the screens stand in it, by their ids. */
  readonly places: ReadonlyMap<string, Box>;
};

const idOf = (one: Entry): string => textIn(one, 'id');
const byId = (all: readonly Entry[]): ReadonlyMap<string, Entry> =>
  new Map(all.map((one) => [idOf(one), one]));

/** The parts of the file that is brought up to date, and names that are free in it. */
function openFile({ file, places }: Before) {
  const [nodes, edges, made] = [entriesIn(file, 'nodes'), entriesIn(file, 'edges'), madeIn(file)];
  const page = entryIn(entryIn(file, OWN), 'page');
  const taken = new Set([...nodes, ...edges].map(idOf));
  [...made.screens, ...made.moves].forEach(({ id }) => {
    taken.add(id);
  });
  return {
    file,
    places,
    nodes,
    edges,
    made,
    /** Boxes on the paper or on a screen, which somebody has drawn. */
    extras: entriesIn(page, 'things').flatMap((thing) =>
      thing['kind'] === 'shape' ? (boxIn(thing) ?? []) : [],
    ),
    comments: entriesIn(page, 'comments'),
    newId(kind: string): string {
      const ids = Array.from({ length: taken.size + 1 }, (_, i) => `${kind}-${String(i + 1)}`);
      const id = ids.find((one) => !taken.has(one)) ?? kind;
      taken.add(id);
      return id;
    },
  };
}
type Open = ReturnType<typeof openFile>;

/** Whether something of somebody's hangs on the screen: a line, a comment, or a shape that stands on it. */
function isHeld({ made, edges, comments, extras, places }: Open, id: string): boolean {
  const ours = new Set(made.moves.map((move) => move.id));
  const box = places.get(id);
  return (
    edges.some(
      (edge) =>
        !ours.has(idOf(edge)) && [textIn(edge, 'source'), textIn(edge, 'target')].includes(id),
    ) ||
    comments.some((comment) => textIn(comment, 'on') === id) ||
    (box !== undefined && extras.some((extra) => isIn(extra, box)))
  );
}

type Screens = {
  /** In the order of the stories. */
  readonly now: readonly MadeScreen[];
  readonly records: readonly MadeScreen[];
  /** Those that are there. One that somebody has deleted is not. */
  readonly nodes: ReadonlyMap<string, Entry>;
};
function screensOf(open: Open, played: Played, out: string): Screens {
  const nodeOf = byId(open.nodes);
  const before = matched(played.screens, open.made.screens, SCREEN_TESTS);
  const nodes = new Map<string, Entry>();
  const now = played.screens.map((screen): MadeScreen => {
    const known = before.get(screen);
    const { label, story, until, scenarios, marks } = screen;
    const made: MadeScreen = {
      id: known?.id ?? open.newId('screen'),
      label,
      story: nameFor(story, until),
      scenarios,
      ...marks,
    };
    const node = known === undefined ? undefined : (nodeOf.get(known.id) ?? known.gone);
    if (known === undefined) nodes.set(made.id, newNode(made));
    else if (node !== undefined) nodes.set(made.id, nodeAgain(node, known, made));
    return made;
  });
  const passed = new Set(now.map(({ id }) => id));
  const others = open.made.screens.flatMap((known): MadeScreen[] => {
    const { id, isOut } = known;
    if (passed.has(id)) return [];
    const node = nodeOf.get(id);
    if (node === undefined) return known.gone === undefined ? [] : [known];
    if (isHeld(open, id)) {
      nodes.set(id, isOut === true ? node : nodeOut(node, known, out));
      return [{ ...known, isOut: true }];
    }
    // Where it stood is worth keeping: a play function that fails for a day ends early
    return OWN in node && isOut !== true ? [{ ...known, gone: node }] : [];
  });
  return { now, records: [...now, ...others], nodes };
}

const sizeIn = (file: Entry): Size => {
  const { width, height } = entryIn(file, SIZE);
  return {
    width: typeof width === 'number' ? width : 0,
    height: typeof height === 'number' ? height : 0,
  };
};
/** All nodes of the next file, each in its place if they have to stay in theirs. */
function placed(open: Open, played: Played, screens: Screens, size: Size): Entry[] {
  const ours = new Set(open.made.screens.map(({ id }) => id));
  const all = new Map([
    ...open.nodes.flatMap((node): [string, Entry][] => {
      const now = screens.nodes.get(idOf(node)) ?? (ours.has(idOf(node)) ? undefined : node);
      return now === undefined ? [] : [[idOf(node), now]];
    }),
    ...screens.nodes,
  ]);
  const isPlaced =
    open.extras.length > 0 ||
    open.comments.some((comment) => textIn(comment, 'on') === '') ||
    [...open.nodes, ...all.values()].some((node) => boxIn(entryIn(node, OWN)) !== undefined);
  if (!isPlaced) return [...all.values()].map(withoutBox);
  const before = sizeIn(open.file);
  const places = new Map<string, Box>();
  all.forEach((node, id) => {
    const box = open.places.get(id) ?? boxIn(entryIn(node, OWN));
    if (box === undefined) return;
    const isUsual = box.width === before.width && box.height === before.height;
    places.set(id, isUsual ? { ...box, ...size } : box);
  });
  screens.now.forEach(({ id }, i) => {
    if (places.has(id) || !all.has(id)) return;
    const [from] = played.moves.flatMap((move) =>
      move.to === i ? (places.get(screens.now[move.from]?.id ?? '') ?? []) : [],
    );
    places.set(id, freePlace(from, [...places.values()], size));
  });
  return [...all].map(([id, node]) => {
    const box = places.get(id);
    return box === undefined ? node : withBox(node, box);
  });
}

function movesOf(
  open: Open,
  played: Played,
  { now, nodes }: { now: readonly MadeScreen[]; nodes: readonly Entry[] },
): { records: MadeMove[]; edges: Entry[] } {
  const ids = new Set(nodes.map(idOf));
  const joins = (edge: Entry): boolean =>
    ids.has(textIn(edge, 'source')) && ids.has(textIn(edge, 'target'));
  const wanted = played.moves.map((move): Omit<MadeMove, 'id'> => ({
    ...move,
    from: now[move.from]?.id ?? '',
    to: now[move.to]?.id ?? '',
  }));
  const before = matched(wanted, open.made.moves, [
    (a, b) => a.from === b.from && a.to === b.to && a.label === b.label,
    (a, b) => a.from === b.from && a.to === b.to,
    (a, b) => a.from === b.from && a.label === b.label,
  ]);
  const edgeOf = byId(open.edges);
  const records: MadeMove[] = [];
  const made = new Map<string, Entry>();
  wanted.forEach((one) => {
    const known = before.get(one);
    const move = { id: known?.id ?? open.newId('move'), ...one };
    const left = known === undefined ? undefined : edgeOf.get(known.id);
    const edge = known === undefined ? newEdge(move) : left && edgeAgain(left, known, move);
    const isThere = edge !== undefined && joins(edge);
    // One that somebody has deleted stays so. A new one to a screen that they deleted waits for that
    if (known !== undefined || isThere) records.push(move);
    if (isThere) made.set(move.id, edge);
  });
  const ours = new Set(open.made.moves.map(({ id }) => id));
  const kept = open.edges.filter((edge) => {
    const id = idOf(edge);
    return ours.has(id) ? made.has(id) : joins(edge);
  });
  return { records, edges: [...new Map([...byId(kept), ...made]).values()] };
}

/** The file as the stories are now. Without `before`, it is made anew. */
export function merged(played: Played, { title, size, out }: About, before?: Before): Entry {
  const file = before?.file ?? {};
  const open = openFile({ file, places: before?.places ?? new Map() });
  const screens = screensOf(open, played, out);
  const nodes = placed(open, played, screens, size);
  const moves = movesOf(open, played, { now: screens.now, nodes });
  const made: Made = { screens: screens.records, moves: moves.records };
  const ours = new Set(
    [...open.made.screens, ...screens.now].flatMap(({ scenarios }) => scenarios),
  );
  const added = entriesIn(file, 'scenarios').filter((one) => !ours.has(idOf(one)));
  const scenarios = [...played.scenarios, ...added];
  const next = {
    ...file,
    epic: title,
    title,
    [SIZE]: size,
    scenarios: scenarios.length === 0 ? undefined : scenarios,
    nodes,
    edges: moves.edges,
  };
  return withMade(entryOf(next), made);
}
