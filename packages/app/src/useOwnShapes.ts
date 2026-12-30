import type { OwnShape } from 'meguri/preact';

import { useEffect, useRef, useState } from '#jsx';

import { openStore, type Store } from './store';

const KEY = 'all';
/** Tells the other windows that there are others now. */
const CHANNEL = 'meguri.shapes';
const NONE: readonly OwnShape[] = [];

const isShape = (value: unknown): value is OwnShape =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  typeof value.name === 'string' &&
  'drawing' in value &&
  typeof value.drawing === 'string';

/** They can have pictures in them, for which `localStorage` is too small. */
const ownStore = openStore('meguri.shapes', 'shapes');

async function write(store: Store, shapes: readonly OwnShape[]): Promise<void> {
  try {
    await store.write(new Map([[KEY, shapes]]));
    const channel = new BroadcastChannel(CHANNEL);
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a channel has no such argument: only windows of this app hear it
    channel.postMessage('');
    channel.close();
  } catch {
    // They last as long as the app is open
  }
}

/** The shapes of the reader's own, which the app keeps from one start to the next, the same in all its windows. */
export function useOwnShapes(
  store: Store = ownStore,
): readonly [readonly OwnShape[], (shapes: readonly OwnShape[]) => void] {
  const [shapes, setShapes] = useState(NONE);
  const nowRef = useRef({ shapes, isRead: false });
  const show = (next: readonly OwnShape[]): void => {
    nowRef.current.shapes = next;
    setShapes(next);
  };
  useEffect(() => {
    const read = async (): Promise<void> => {
      try {
        const found = await store.read(KEY);
        const old = Array.isArray(found) ? found.filter(isShape) : NONE;
        // One can have been added before the others were read
        const early = nowRef.current.isRead ? NONE : nowRef.current.shapes;
        nowRef.current.isRead = true;
        show([...old, ...early]);
        if (early.length > 0) await write(store, nowRef.current.shapes);
      } catch {
        // Nothing is written either: that would take the place of those that could not be read
      }
    };
    void read();
    const channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener('message', () => void read());
    return () => channel.close();
  }, [store]);
  return [
    shapes,
    (next) => {
      show(next);
      if (nowRef.current.isRead) void write(store, next);
    },
  ];
}
