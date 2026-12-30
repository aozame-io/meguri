/** The Mermaid text of things on a page: the one that they were made of, with all that was changed in the drawing. */
import { NO_THING, type ThingId } from '../brands';
import { drizzleHere } from '../drizzle/later';
import { isDesign } from '../dynamo/known';
import { dynamoHere } from '../dynamo/later';
import type { Thing } from '../model';
import { isLate, isOneWay, isPlotted, lateScribed } from '../more/later';
import { familyOf, type Family } from '../shapes/place';
import { CLASS_GRAMMAR, CLASS_TONGUE } from './classScribe';
import { rewriteContexts } from './contextMoves';
import { CONTEXT_HEADER, DYNAMIC } from './contexts';
import { contextTongue } from './contextScribe';
import { drawnBy, type Drawn, type Names, type Tongue } from './drawn';
import { ENTITY_GRAMMAR, ENTITY_TONGUE } from './entityScribe';
import { namedGroups, rewriteFlow } from './flowScribe';
import { FLOW_HEADER } from './flowText';
import { FLOW_TONGUE } from './flowWords';
import { keyed, type Keyed } from './keys';
import { bare } from './lines';
import { rewriteLines } from './lineScribe';
import { scribedIdeas } from './mindScribe';
import { planned } from './planScribe';
import { nameAfter, renamed, renamesOf, type Renames } from './renames';
import type { Rewritten, Saying } from './saying';
import { scribedScore } from './sequenceScribe';
import { scribedTables } from './sqlScribe';
import { STATE_GRAMMAR, STATE_TONGUE } from './stateScribe';
import type { Home } from './things';
import { tellsTables, writesDrizzle } from './written';

type Scribe = {
  readonly header: RegExp;
  readonly tongue: Tongue;
  readonly rewrite: (text: string, was: Saying, now: Saying, renames: Renames) => Rewritten;
  /** The text said in another way, that has a name for everything. */
  readonly tidied?: (text: string) => string;
  /** Whether all may be written anew where the old text cannot be mended. */
  readonly isAnew?: boolean;
};
const SCRIBES: readonly Scribe[] = [
  {
    header: FLOW_HEADER,
    tongue: FLOW_TONGUE,
    rewrite: rewriteFlow,
    tidied: namedGroups,
  },
  {
    header: /^erDiagram\b/u,
    tongue: ENTITY_TONGUE,
    rewrite: rewriteLines(ENTITY_GRAMMAR),
    isAnew: true,
  },
  {
    header: /^classDiagram(?:-v2)?\b/u,
    tongue: CLASS_TONGUE,
    rewrite: rewriteLines(CLASS_GRAMMAR),
    isAnew: true,
  },
  {
    header: /^stateDiagram(?:-v2)?\b/u,
    tongue: STATE_TONGUE,
    rewrite: rewriteLines(STATE_GRAMMAR),
    isAnew: true,
  },
  { header: DYNAMIC, tongue: contextTongue(true), rewrite: rewriteContexts, isAnew: true },
  { header: CONTEXT_HEADER, tongue: contextTongue(false), rewrite: rewriteContexts, isAnew: true },
];

const GANTT = /^gantt\b/iu;
const SEQUENCE = /^sequenceDiagram\b/u;
/** Kinds that are told in a way of their own. */
const OWN: readonly (readonly [RegExp, typeof scribedScore])[] = [
  [SEQUENCE, scribedScore],
  [/^mindmap(?!\S)/u, scribedIdeas],
  [GANTT, planned],
];
/** A schema of Drizzle, as soon as what writes it is there. */
const scribedSchema: typeof scribedScore = (text, scope, old, read) =>
  scribedTables(text, scope, old, read, drizzleHere());
const ownScribe = (text: string): typeof scribedScore | undefined => {
  if (isDesign(text)) return dynamoHere()?.scribedDesign;
  const start = bare(text).trimStart();
  return (
    OWN.find(([header]) => header.test(start))?.[1] ??
    (tellsTables(text) ? scribedTables : writesDrizzle(text) ? scribedSchema : undefined)
  );
};
const NOTHING: Saying = { nodes: new Map(), groups: new Map(), edges: new Map() };

/** What the text says, or nothing where it cannot be read. */
function tellingOf(text: string, home: Home): Keyed | undefined {
  try {
    return keyed(text, home);
  } catch {
    return undefined;
  }
}
const drawnIn = ({ things, names }: Keyed, tongue: Tongue): Drawn =>
  drawnBy(familyOf(things), things, tongue, names);

const same = (a: object | undefined, b: object): boolean => {
  const others = new Map(Object.entries(a ?? {}));
  return Object.entries(b).every(
    ([name, value]) => name === 'look' || name === 'line' || others.get(name) === value,
  );
};
/** What a note is called in the text: they have numbers there. */
const numbered = (order: readonly string[], id: string): string =>
  `note ${String(order.indexOf(id) + 1)}`;
/** Whether a text says all that it should, but for looks that it has no words for. */
function isSaid(
  { nodes, groups, edges, notes = new Map() }: Saying,
  wanted: Saying,
  order: readonly string[],
  noteOrder: readonly string[],
): boolean {
  return (
    notes.size === (wanted.notes?.size ?? 0) &&
    [...(wanted.notes ?? [])].every(([id, note]) =>
      same(notes.get(numbered(noteOrder, id)), note),
    ) &&
    nodes.size === wanted.nodes.size &&
    groups.size === wanted.groups.size &&
    [...wanted.nodes].every(([id, node]) => same(nodes.get(id), node)) &&
    [...wanted.groups].every(([id, group]) => same(groups.get(id), group)) &&
    [...wanted.edges].every(([key, edge]) => same(edges.get(String(order.indexOf(key))), edge))
  );
}

export type Scribed = {
  readonly text: string;
  /** What the text calls the things on the page, by their ids. */
  readonly keys: ReadonlyMap<string, string>;
};
/** Those that a text is about: `ids`, which are known to it by the keys that they were told with. */
export type Scope = { readonly family: Family; readonly things: readonly Thing[] };

/** The keys for what is on the page, of the things that the new text tells. */
function keysFor(
  now: Names,
  { edges, notes = [] }: Rewritten,
  told: Keyed,
  toldNames: Names,
): Map<string, string> {
  const keys = new Map(told.things.map(({ id, told: own }) => [id, own?.key ?? '']));
  const flip = (all: ReadonlyMap<ThingId, string>): Map<string, string> =>
    new Map([...all].map(([id, name]) => [name, keys.get(id) ?? '']));
  const [things, lines] = [flip(toldNames.things), flip(told.names.lines)];
  const lineIn = (key: string): string => String(edges.indexOf(key));
  const nameIn = (name: string): string => {
    if (notes.includes(name)) return numbered(notes, name);
    const { side, key } = /^(?<side>start|end):(?<key>.*)$/su.exec(name)?.groups ?? {};
    return side === undefined || key === undefined ? name : `${side}:${lineIn(key)}`;
  };
  const found = [
    ...[...now.things].map(([id, name]) => [id, things.get(nameIn(name))] as const),
    ...[...now.lines].map(([id, key]) => [id, lines.get(lineIn(key))] as const),
  ];
  return new Map(found.flatMap(([id, key]) => (key === undefined ? [] : [[id, key] as const])));
}

const scribeFor = (text: string): Scribe | undefined => {
  const start = bare(text).trimStart();
  return SCRIBES.find(({ header }) => header.test(start));
};
const isLateText = (text: string): boolean => isLate(bare(text).trimStart());
const FENCED = /^(?<open>\s*```[^\n]*\n)(?<inner>[\s\S]*?)(?<close>\n[^\S\n]*```\s*)$/u;

/**
 * The text of a drawing as it is now, from what it told before. `old` are the things of that text with the keys that
 * those on the page have.
 */
function mended(
  text: string,
  { family, things }: Scope,
  { tongue, rewrite, isAnew = false }: Scribe,
  home: Home,
  old: readonly Thing[] | undefined,
): Scribed | undefined {
  const before = tellingOf(text, home);
  const ids = new Map(old?.map((thing, i) => [thing.told?.key, before?.things[i]?.id ?? NO_THING]));
  const found = new Set<string>();
  /** The names of things on the page that the text knows. A second one with the same key is a copy. */
  const known = (all: Names[keyof Names] | undefined, kind: Thing['kind']): Map<ThingId, string> =>
    new Map(
      things.flatMap((thing): [ThingId, string][] => {
        const key = thing.told?.key;
        const name = all?.get(ids.get(key) ?? NO_THING);
        if (thing.kind !== kind || key === undefined || name === undefined || found.has(key))
          return [];
        found.add(key);
        return [[thing.id, name]];
      }),
    );
  const names = {
    things: known(before?.names.things, 'shape'),
    lines: known(before?.names.lines, 'line'),
  };
  const words = text.match(/[\p{L}\p{N}_]+/gu) ?? [];
  const drawn = drawnBy(family, things, tongue, names, words);
  const was = before === undefined ? NOTHING : drawnIn(before, tongue).saying;
  const renames = renamesOf(was, drawn.saying, tongue, words);
  const now = renamed(drawn.saying, renames);
  const nowNames = {
    things: new Map([...drawn.names.things].map(([id, name]) => [id, nameAfter(renames, name)])),
    lines: drawn.names.lines,
  };
  const checked = (next: Rewritten): Scribed | undefined => {
    const told = tellingOf(next.text, home);
    if (told === undefined) return undefined;
    const { saying, names: toldNames } = drawnIn(told, tongue);
    return isSaid(saying, now, next.edges, next.notes ?? [])
      ? { text: next.text, keys: keysFor(nowNames, next, told, toldNames) }
      : undefined;
  };
  const header = /^[^\n;]*/u.exec(bare(text).trimStart())?.[0].trim() ?? '';
  const mendedText =
    before === undefined ? undefined : checked(rewrite(text, renamed(was, renames), now, renames));
  return before !== undefined && (mendedText !== undefined || !isAnew)
    ? mendedText
    : checked(rewrite(header, NOTHING, now, new Map()));
}

/** The text for what is in the scope now. Nothing for a kind of text that is only read. */
export function scribed(whole: string, scope: Scope, home: Home): Scribed | undefined {
  const { open = '', inner = whole, close = '' } = FENCED.exec(whole)?.groups ?? {};
  if (isLateText(inner)) {
    const next = lateScribed(inner, scope, home);
    return next && { ...next, text: `${open}${next.text}${close}` };
  }
  const own = ownScribe(inner);
  if (own !== undefined) {
    const told = tellingOf(inner, home);
    const next = told && own(inner, scope, told, (text) => tellingOf(text, home));
    return next === undefined ? undefined : { ...next, text: `${open}${next.text}${close}` };
  }
  const scribe = scribeFor(inner);
  if (scribe === undefined) return undefined;
  const old = tellingOf(inner, home)?.things;
  const found =
    mended(inner, scope, scribe, home, old) ??
    (scribe.tidied === undefined || old === undefined
      ? undefined
      : mended(scribe.tidied(inner), scope, scribe, home, old));
  return found === undefined ? undefined : { ...found, text: `${open}${found.text}${close}` };
}

const NO_TEXT: Keyed = {
  things: [],
  names: { things: new Map(), lines: new Map() },
  marks: new Map(),
};
/** SQL for tables that have no text yet. */
export function scribedSql(scope: Scope, home: Home): Scribed | undefined {
  const found = scribedTables('', scope, NO_TEXT, (text) => tellingOf(text, home));
  return found && { ...found, text: found.text.trim() };
}

/** What a text says of the way that all goes: with another one, everything finds a new place. */
export const waysIn = (text: string): string =>
  [
    ...bare(text).matchAll(
      /^\s*(?:flowchart(?:-elk)?|graph|(?:swimlane|agentflow)(?:-beta)?|direction)\s+(?<to>[A-Z]{2})\b/gmu,
    ),
  ]
    .map(({ groups }) => groups?.['to'] ?? '')
    .join(' ');
const innerOf = (text: string): string => FENCED.exec(text)?.groups?.['inner'] ?? text;
/** Whether places in the drawing mean something in the text: what is above comes first there. */
export const isInOrder = (text: string): boolean => SEQUENCE.test(bare(innerOf(text)).trimStart());
/** Whether a text is a plan, where each place in the drawing is a time. */
export const isPlan = (text: string): boolean => GANTT.test(bare(innerOf(text)).trimStart());
/** Whether a text is of the kind that has words for any drawing. */
export const isFlowchart = (text: string): boolean =>
  scribeFor(innerOf(text))?.tongue === FLOW_TONGUE;
/** Whether a text is an ER diagram of Mermaid. */
export const tellsEntities = (text: string): boolean =>
  scribeFor(innerOf(text))?.tongue === ENTITY_TONGUE;
/** Whether the text says where all stands, so that nothing is held where it was. */
export const placesAll = (text: string): boolean =>
  isPlan(text) || (isLateText(innerOf(text)) && isPlotted(innerOf(text)));
/** Whether the text shows in the drawing, but no change there has words in it. */
export const isOnlyShown = (text: string): boolean => isOneWay(bare(innerOf(text)).trimStart());
/** Whether changes in the drawing find their way into such a text. */
export const isScribed = (text: string): boolean =>
  isLateText(innerOf(text)) ||
  ownScribe(innerOf(text)) !== undefined ||
  scribeFor(innerOf(text)) !== undefined;
