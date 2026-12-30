/** The shapes of the reader's own: there again after a new start, and in the other windows. */
import { afterEach, expect, test } from 'bun:test';

import type { OwnShape } from 'meguri/preact';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { clear, draw } from '../../../tests/stage';
import type { Store } from '../src/store';
import { useOwnShapes } from '../src/useOwnShapes';
import { drawing, fakeStore } from './fakes';

setupDom();
afterEach(clear);

const shape = (name: string): OwnShape => ({ name, drawing: drawing(name) });
type Window = { names: () => readonly string[]; add: (name: string) => void };

/** One window of the app, with what it shows. */
function openWindow(store: Store): Window {
  let latest: ReturnType<typeof useOwnShapes> = [[], () => {}];
  // Drawn into a place of its own, with nothing to see
  draw<{ store: Store }>(
    (props) => {
      latest = useOwnShapes(props.store);
      return null;
    },
    { store },
  );
  return {
    names: () => latest[0].map(({ name }) => name),
    add: (name) => latest[1]([...latest[0], shape(name)]),
  };
}

test('they are there again after a new start', async () => {
  const kept = new Map<string, unknown>();
  const store = fakeStore(kept);
  const first = openWindow(store);
  await flush();
  first.add('Server');
  await waitFor(() => kept.size > 0);
  clear();
  const second = openWindow(store);
  await waitFor(() => second.names().length > 0);
  expect(second.names()).toEqual(['Server']);
});

test('one that is added before the others are read takes the place of none', async () => {
  const kept = new Map<string, unknown>([['all', [shape('Old')]]]);
  const window = openWindow(fakeStore(kept));
  window.add('New');
  await waitFor(() => window.names().length === 2);
  expect(window.names()).toEqual(['Old', 'New']);
  expect(kept.get('all')).toEqual([shape('Old'), shape('New')]);
});

test('nothing is written over those that could not be read', async () => {
  const kept = new Map<string, unknown>([['all', [shape('Old')]]]);
  const window = openWindow({
    ...fakeStore(kept),
    read: () => Promise.reject(new Error('no answer')),
  });
  await flush();
  window.add('New');
  await flush();
  expect(window.names()).toEqual(['New']);
  expect(kept.get('all')).toEqual([shape('Old')]);
});
test('what cannot be understood is not shown, and is still there afterwards', async () => {
  const later = { title: 'of a later version' };
  const kept = new Map<string, unknown>([['all', [later, shape('Old')]]]);
  const window = openWindow(fakeStore(kept));
  await waitFor(() => window.names().length === 1);
  window.add('New');
  await flush();
  expect(window.names()).toEqual(['Old', 'New']);
  expect(kept.get('all')).toEqual([shape('Old'), shape('New'), later]);
});
