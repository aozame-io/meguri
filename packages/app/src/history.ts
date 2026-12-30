/**
 * Earlier states of the drawings, which the app keeps by itself. They are in a database of their own, next to the list
 * (shelf.ts), and a drawing never waits for them: one that cannot be written is left out.
 */
import { openStore, type Store } from './store';

/** Why it was kept, other than that time went by: much was taken away after it, or an earlier state took its place. */
export type Reason = 'cut' | 'back';
export type Version = {
  readonly key: string;
  readonly time: number;
  readonly reason: Reason | undefined;
  /** In bytes, as it is kept. */
  readonly size: number;
};
/** A drawing as its file would have it. */
export type Told = { readonly text: string; readonly name: string | undefined };
export type History = {
  /** The last one first. */
  list: (id: string) => Promise<readonly Version[]>;
  read: (key: string) => Promise<Told | undefined>;
  add: (id: string, told: Told, time: number, reason?: Reason) => Promise<void>;
  drop: (id: string) => Promise<void>;
};

const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
/** So many of a drawing, and so many bytes, at most. */
const [MOST, ROOM] = [100, 20_000_000];

/** How far apart those of this age are. All of the last hour stay. */
function apart(age: number): number {
  if (age < HOUR) return 0;
  if (age < DAY) return HOUR;
  return age < 30 * DAY ? DAY : 7 * DAY;
}
/** Those that stay: the older they are, the fewer. What was kept for a reason does not go because of one without. */
export function thinned(versions: readonly Version[], now: number): readonly Version[] {
  const seen = new Set<string>();
  let room = ROOM;
  return versions
    .filter(({ time, reason = '' }) => {
      const step = apart(now - time);
      if (step === 0) return true;
      const place = `${reason} ${String(step)} ${String(Math.floor(time / step))}`;
      const isFirst = !seen.has(place);
      seen.add(place);
      return isFirst;
    })
    .filter(({ size }, at) => {
      room -= size;
      return at === 0 || (at < MOST && room >= 0);
    });
}

/** All that the list needs is in the key, so that no drawing is read for it. */
const keyOf = (id: string, time: number, size: number, reason: Reason | undefined): string =>
  [id, String(time), String(size), reason ?? '-'].join(' ');
function versionAt(key: string): Version {
  const [, time, size, reason] = key.split(' ');
  return {
    key,
    time: Number(time),
    size: Number(size),
    reason: reason === 'cut' || reason === 'back' ? reason : undefined,
  };
}

const through = (bytes: Blob, by: CompressionStream | DecompressionStream): Promise<Blob> =>
  new Response(bytes.stream().pipeThrough(by)).blob();
const packed = async (text: string): Promise<ArrayBuffer> => {
  const small = await through(new Blob([text]), new CompressionStream('gzip'));
  return small.arrayBuffer();
};
const unpacked = async (bytes: ArrayBuffer): Promise<string> => {
  const large = await through(new Blob([bytes]), new DecompressionStream('gzip'));
  return large.text();
};

export function keptHistory(store: Store = openStore('meguri.history', 'versions')): History {
  const list = async (id: string): Promise<readonly Version[]> => {
    const keys = await store.keys();
    return keys
      .filter((key) => key.startsWith(`${id} `))
      .map((key) => versionAt(key))
      .toSorted((a, b) => b.time - a.time);
  };
  return {
    list,
    async read(key) {
      const found = await store.read(key);
      if (typeof found !== 'object' || found === null || !('packed' in found)) return undefined;
      if (!(found.packed instanceof ArrayBuffer)) return undefined;
      const name = 'name' in found && typeof found.name === 'string' ? found.name : undefined;
      return { name, text: await unpacked(found.packed) };
    },
    async add(id, { text, name }, time, reason) {
      const bytes = await packed(text);
      const key = keyOf(id, time, bytes.byteLength, reason);
      const before = await list(id);
      const all = [versionAt(key), ...before].toSorted((a, b) => b.time - a.time);
      const stay = new Set(thinned(all, Date.now()).map((one) => one.key));
      const gone = before.filter((one) => !stay.has(one.key));
      await store.write(
        new Map<string, unknown>([
          ...gone.map((one) => [one.key, undefined] as const),
          [key, { packed: bytes, name }],
        ]),
      );
    },
    async drop(id) {
      const all = await list(id);
      await store.write(new Map(all.map(({ key }) => [key, undefined])));
    },
  };
}

/** What is seen of one drawing while it is open. */
export type Recorder = {
  /** It is kept as it is now. `isLeft` when the reader goes away from it. */
  note: (told: Told, count: number, isLeft: boolean) => Promise<void>;
  /** Another state takes the place of this one. */
  before: (told: Told) => Promise<void>;
  /** What it was told is in the history. */
  done: () => Promise<void>;
};
/** Two are at least so far apart, unless the drawing is left. */
const OFTEN = 2 * MINUTE;

/** `first` is the drawing as it was opened. It is kept too, with the first change. */
export function createRecorder(
  history: History,
  id: string,
  first?: { read: () => Told; count: number; time: number },
): Recorder {
  let last: { text: string; time: number } | undefined;
  /** The state with the most in it since the last one that was kept. */
  let full: { told: Told; count: number } | undefined;
  let work: Promise<void> | undefined;
  const add = async (told: Told, time: number, reason?: Reason): Promise<void> => {
    if (told.text === last?.text) return;
    last = { text: told.text, time: Date.now() };
    await history.add(id, told, time, reason);
  };
  const begin = async (): Promise<void> => {
    const [newest] = await history.list(id);
    if (newest !== undefined) {
      const told = await history.read(newest.key);
      if (told !== undefined) last = { text: told.text, time: newest.time };
    }
    if (first === undefined) return;
    const told = first.read();
    full = { told, count: first.count };
    // Behind the last one that is there, whatever the clock of the file says
    await add(told, Math.max(first.time, (newest?.time ?? 0) + 1));
  };
  let begun: Promise<void> | undefined;
  /** One after the other. The disk can be full, or there is none: then there is no history. */
  const queue = (next: () => Promise<void>): Promise<void> => {
    const previous = work;
    const doing = async (): Promise<void> => {
      await previous;
      try {
        begun ??= begin();
        await begun;
        await next();
      } catch {
        // The drawing itself is kept elsewhere
      }
    };
    work = doing();
    return work;
  };
  return {
    note: (told, count, isLeft) =>
      queue(async () => {
        const now = Date.now();
        if (full !== undefined && full.count - count >= 2 && count <= full.count * 0.75) {
          await add(full.told, now - 1, 'cut');
          full = { told, count };
        } else if (full === undefined || count >= full.count) full = { told, count };
        if (last !== undefined && !isLeft && now - last.time < OFTEN) return;
        await add(told, now);
        full = { told, count };
      }),
    before: (told) =>
      queue(async () => {
        await add(told, Date.now(), 'back');
        full = undefined;
      }),
    done: () => work ?? Promise.resolve(),
  };
}
