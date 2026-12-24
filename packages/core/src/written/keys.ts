/** Names for what a text became, which stay the same when another part of the text changes. */
import { plain, type Thing } from '../model';
import type { Home } from './things';
import { writtenThings } from './written';

const LONGEST = 60;

/**
 * The things that a text tells, each with its key: the name that the text has for it, or else what it lies in or goes
 * between, and what it says.
 */
export function keyedThings(text: string, home: Home): Thing[] {
  const names = new Map<string, string>();
  const name = (id: string, key: string): void => {
    names.set(id, key);
  };
  const things = writtenThings(text, { ...home, name });
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  const keys = new Map<string, string>();
  const counts = new Map<string, number>();
  const baseOf = (thing: Thing): string => {
    const own = names.get(thing.id);
    if (own !== undefined) return own;
    if (thing.kind === 'line') return `${keyOf(thing.from.thing)}>${keyOf(thing.to.thing)}`;
    const form = thing.kind === 'shape' ? thing.shape : '';
    return `${keyOf(thing.parent)}/${form}:${plain(thing.text).slice(0, LONGEST)}`;
  };
  const keyOf = (id: string | undefined): string => {
    const thing = byId.get(id ?? '');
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
  return things.map(withKey);
}
