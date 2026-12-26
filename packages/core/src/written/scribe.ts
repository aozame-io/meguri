/** The Mermaid text of things on a page: the one that they were made of, with all that was changed in the drawing. */
import type { Thing } from '../model';
import { familyOf, type Family } from '../shapes/place';
import { drawnBy, type Drawn, type Names, type Tongue } from './drawn';
import { namedGroups, rewriteFlow } from './flowScribe';
import { FLOW_TONGUE } from './flowWords';
import { keyed, type Keyed } from './keys';
import { bare } from './lines';
import type { Rewritten, Saying } from './saying';
import type { Home } from './things';

type Scribe = {
  readonly header: RegExp;
  readonly tongue: Tongue;
  readonly rewrite: (text: string, was: Saying, now: Saying) => Rewritten;
  /** The text said in another way, that has a name for everything. */
  readonly tidied?: (text: string) => string;
};
const SCRIBES: readonly Scribe[] = [
  {
    header: /^(?:flowchart(?:-elk)?|graph)\b/u,
    tongue: FLOW_TONGUE,
    rewrite: rewriteFlow,
    tidied: namedGroups,
  },
];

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
  return Object.entries(b).every(([name, value]) => name === 'look' || others.get(name) === value);
};
/** Whether a text says all that it should, but for looks that it has no words for. */
function isSaid(
  { nodes, groups, edges }: Saying,
  wanted: Saying,
  order: readonly string[],
): boolean {
  return (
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

function keysFor({ names }: Drawn, order: readonly string[], told: Keyed): Map<string, string> {
  const keys = new Map(told.things.map(({ id, told: own }) => [id, own?.key ?? '']));
  const flip = (all: ReadonlyMap<string, string>): Map<string, string> =>
    new Map([...all].map(([id, name]) => [name, keys.get(id) ?? '']));
  const [things, lines] = [flip(told.names.things), flip(told.names.lines)];
  const found = [
    ...[...names.things].map(([id, name]) => [id, things.get(name)] as const),
    ...[...names.lines].map(([id, key]) => [id, lines.get(String(order.indexOf(key)))] as const),
  ];
  return new Map(found.flatMap(([id, key]) => (key === undefined ? [] : [[id, key] as const])));
}

const scribeFor = (text: string): Scribe | undefined => {
  const start = bare(text).trimStart();
  return SCRIBES.find(({ header }) => header.test(start));
};
const FENCED = /^(?<open>\s*```[^\n]*\n)(?<inner>[\s\S]*?)(?<close>\n[^\S\n]*```\s*)$/u;

/**
 * The text of a drawing as it is now, from what it told before. `old` are the things of that text with the keys that
 * those on the page have.
 */
function mended(
  text: string,
  { family, things }: Scope,
  { tongue, rewrite }: Scribe,
  home: Home,
  old: readonly Thing[] | undefined,
): Scribed | undefined {
  const before = tellingOf(text, home);
  const ids = new Map(old?.map((thing, i) => [thing.told?.key, before?.things[i]?.id ?? '']));
  const found = new Set<string>();
  /** The names of things on the page that the text knows. A second one with the same key is a copy. */
  const known = (all: Names[keyof Names] | undefined, kind: Thing['kind']): Map<string, string> =>
    new Map(
      things.flatMap((thing): [string, string][] => {
        const key = thing.told?.key;
        const name = all?.get(ids.get(key) ?? '');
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
  const now = drawnBy(family, things, tongue, names, words);
  const checked = ({ text: next, edges }: Rewritten): Scribed | undefined => {
    const told = tellingOf(next, home);
    return told !== undefined && isSaid(drawnIn(told, tongue).saying, now.saying, edges)
      ? { text: next, keys: keysFor(now, edges, told) }
      : undefined;
  };
  if (before !== undefined)
    return checked(rewrite(text, drawnIn(before, tongue).saying, now.saying));
  const header = /^[^\n;]*/u.exec(bare(text).trimStart())?.[0].trim() ?? '';
  return checked(rewrite(header, NOTHING, now.saying));
}

/** The text for what is in the scope now. Nothing for a kind of text that is only read. */
export function scribed(whole: string, scope: Scope, home: Home): Scribed | undefined {
  const { open = '', inner = whole, close = '' } = FENCED.exec(whole)?.groups ?? {};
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

/** What a text says of the way that all goes: with another one, everything finds a new place. */
export const waysIn = (text: string): string =>
  [...bare(text).matchAll(/^\s*(?:flowchart(?:-elk)?|graph|direction)\s+(?<to>[A-Z]{2})\b/gmu)]
    .map(({ groups }) => groups?.['to'] ?? '')
    .join(' ');
/** Whether changes in the drawing find their way into such a text. */
export const isScribed = (text: string): boolean =>
  scribeFor(FENCED.exec(text)?.groups?.['inner'] ?? text) !== undefined;
