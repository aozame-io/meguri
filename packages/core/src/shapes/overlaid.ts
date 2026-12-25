/**
 * A map with a few other values than one that stays as it is. To copy a large map takes longer than all that a step of a
 * drag has to work out, so what is made for each step lies over the map from before.
 */

/** With more than this part of it changed, a copy is no slower. */
const MOST = 1 / 8;
const FEW = 64;

/** It goes in the order that a `Map` would: what was taken out and put in again comes last. */
export class Overlaid<K, V> implements ReadonlyMap<K, V> {
  readonly #under: ReadonlyMap<K, V>;
  readonly #own: Map<K, V>;
  /** Of the map below, what is not there, or is after all others. */
  readonly #gone: Set<K>;

  /** Begins as the same map. That one must not change any more. */
  constructor(from: ReadonlyMap<K, V>) {
    const over: Overlaid<K, V> | undefined = from instanceof Overlaid ? from : undefined;
    const isThin = over !== undefined && over.#own.size <= Math.max(FEW, over.#under.size * MOST);
    this.#under = isThin ? over.#under : over === undefined ? from : new Map(over);
    this.#own = new Map(isThin ? over.#own : []);
    this.#gone = new Set(isThin ? over.#gone : []);
  }

  #isInPlace(key: K): boolean {
    return this.#under.has(key) && !this.#gone.has(key);
  }
  has(key: K): boolean {
    return this.#own.has(key) || this.#isInPlace(key);
  }
  get(key: K): V | undefined {
    const own = this.#own.get(key);
    if (own !== undefined || this.#own.has(key)) return own;
    return this.#gone.has(key) ? undefined : this.#under.get(key);
  }
  set(key: K, value: V): this {
    this.#own.set(key, value);
    return this;
  }
  delete(key: K): boolean {
    const had = this.has(key);
    this.#own.delete(key);
    if (this.#under.has(key)) this.#gone.add(key);
    return had;
  }
  drop(keys: Iterable<K>): void {
    // oxlint-disable-next-line no-restricted-syntax -- takes any iterable, at each step of a drag
    for (const key of keys) this.delete(key);
  }
  get size(): number {
    let size = this.#under.size - this.#gone.size;
    // oxlint-disable-next-line no-restricted-syntax -- counts without a list of the keys
    for (const key of this.#own.keys()) if (!this.#isInPlace(key)) size += 1;
    return size;
  }
  *entries(): MapIterator<[K, V]> {
    // oxlint-disable-next-line no-restricted-syntax -- yields one after the other, so that a step of a drag copies nothing
    for (const entry of this.#under) {
      const [key] = entry;
      if (this.#gone.has(key)) continue;
      const own = this.#own.get(key);
      yield own === undefined ? entry : [key, own];
    }
    // oxlint-disable-next-line no-restricted-syntax -- a yield cannot be in a callback
    for (const entry of this.#own) if (!this.#isInPlace(entry[0])) yield entry;
  }
  *keys(): MapIterator<K> {
    // oxlint-disable-next-line no-restricted-syntax -- a yield cannot be in a callback
    for (const [key] of this.entries()) yield key;
  }
  *values(): MapIterator<V> {
    // oxlint-disable-next-line no-restricted-syntax -- a yield cannot be in a callback
    for (const [, value] of this.entries()) yield value;
  }
  [Symbol.iterator](): MapIterator<[K, V]> {
    return this.entries();
  }
  forEach(each: (value: V, key: K, map: ReadonlyMap<K, V>) => void): void {
    // oxlint-disable-next-line no-restricted-syntax -- goes through its own iterator without a list
    for (const [key, value] of this.entries()) each(value, key, this);
  }
}
