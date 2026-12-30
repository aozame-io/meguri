/** Names for what a text became, which stay the same when another part of the text changes. */
import { NO_THING, type ThingId } from '../brands';
import { plain, type Thing } from '../model';
import type { Names } from './drawn';
import type { Home } from './things';
import { toldBy } from './written';

const LONGEST = 60;

export type Keyed = {
  readonly things: readonly Thing[];
  readonly names: Names;
  /** What the things of a sequence diagram are in the text, by their ids. */
  readonly marks: ReadonlyMap<ThingId, string>;
};
export const keyedThings = (text: string, home: Home): readonly Thing[] => keyed(text, home).things;
/**
 * The things that a text tells, each with its key: the name that the text has for it, or else what it lies in or goes
 * between, and what it says.
 */
export function keyed(text: string, home: Home): Keyed {
  const names = new Map<ThingId, string>();
  const lines = new Map<ThingId, string>();
  const marks = new Map<ThingId, string>();
  const mark = (id: ThingId, what: string): void => {
    marks.set(id, what);
  };
  const name = (id: ThingId, key: string): void => {
    names.set(id, key);
  };
  const nameLine = (id: ThingId, number: number): void => {
    lines.set(id, String(number));
  };
  const things = toldBy(text, { ...home, name, nameLine, mark });
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  const keys = new Map<ThingId, string>();
  const counts = new Map<string, number>();
  const baseOf = (thing: Thing): string => {
    const own = names.get(thing.id);
    if (own !== undefined) return own;
    if (thing.kind === 'line') return `${keyOf(thing.from.thing)}>${keyOf(thing.to.thing)}`;
    const form = thing.kind === 'shape' ? thing.shape : '';
    return `${keyOf(thing.parent)}/${form}:${plain(thing.text).slice(0, LONGEST)}`;
  };
  const keyOf = (id: ThingId | undefined): string => {
    const thing = byId.get(id ?? NO_THING);
    if (thing === undefined) return '';
    const known = keys.get(thing.id);
    if (known !== undefined) return known;
    const base = baseOf(thing);
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    const key = count === 1 ? base : `${base} ${String(count)}`;
    keys.set(thing.id, key);
    return key;
  };
  const withKey = (thing: Thing): Thing => ({ ...thing, told: { key: keyOf(thing.id) } });
  return { things: things.map(withKey), names: { things: names, lines }, marks };
}
