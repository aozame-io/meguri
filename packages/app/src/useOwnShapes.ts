import type { OwnShape } from 'meguri/preact';
import { is, unknown } from 'valibot';

import { useEffect, useRef, useState } from '#jsx';

import { fittingOf, OwnShapeOf } from './checked';
import { openStore, type Store } from './store';

const KEY = 'all';
/** Tells the other windows that there are others now. */
const CHANNEL = 'meguri.shapes';
type Now = { shapes: readonly OwnShape[]; odd: readonly unknown[]; isRead: boolean };
const NONE: readonly OwnShape[] = [];

/** They can have pictures in them, for which `localStorage` is too small. */
const ownStore = openStore('meguri.shapes', 'shapes');

/** `odd` is what was there and does not fit: a later version may know it. */
async function write(
  store: Store,
  shapes: readonly OwnShape[],
  odd: readonly unknown[],
): Promise<void> {
  try {
    await store.write(new Map([[KEY, [...shapes, ...odd]]]));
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
  const nowRef = useRef<Now>({ shapes, odd: [], isRead: false });
  const show = (next: readonly OwnShape[]): void => {
    nowRef.current.shapes = next;
    setShapes(next);
  };
  useEffect(() => {
    const read = async (): Promise<void> => {
      try {
        const found = await store.read(KEY);
        const old = fittingOf(OwnShapeOf, found) ?? NONE;
        nowRef.current.odd = (fittingOf(unknown(), found) ?? []).filter(
          (one) => !is(OwnShapeOf, one),
        );
        // One can have been added before the others were read
        const early = nowRef.current.isRead ? NONE : nowRef.current.shapes;
        nowRef.current.isRead = true;
        // Without any, the whole app would be drawn once more for nothing, right at the start
        if (old.length > 0 || nowRef.current.shapes.length > 0) show([...old, ...early]);
        if (early.length > 0) await write(store, nowRef.current.shapes, nowRef.current.odd);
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
      if (nowRef.current.isRead) void write(store, next, nowRef.current.odd);
    },
  ];
}
