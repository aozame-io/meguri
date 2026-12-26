/** The effects of the editor in hono/jsx: each starts once, and what started is cleaned up. */
import { beforeAll, beforeEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';

setupDom();

let log: string[];
type Now = { id: string; times: number; on: boolean };
let to: (what: Partial<Now>) => void;
const heard = (set: (next: (before: Now) => Now) => void): void => {
  to = (what) => {
    set((before) => ({ ...before, ...what }));
  };
};
let start: () => void;
/** What was drawn is on the page, and the next frame has not come. */
const drawn = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
};

beforeAll(async () => {
  const [{ jsx }, { render }, { useEffect, useState }] = await Promise.all([
    import('hono/jsx'),
    import('hono/jsx/dom'),
    import('../src/runtime.hono'),
  ]);
  function Part({ id }: { id: string }) {
    useEffect(() => {
      log.push(`on ${id}`);
      return () => {
        log.push(`off ${id}`);
      };
    }, [id]);
    return jsx('i', {}, id);
  }
  function App() {
    const [now, setNow] = useState({ id: 'a', times: 0, on: true });
    heard(setNow);
    return jsx('div', { title: String(now.times) }, now.on ? jsx(Part, { id: now.id }) : null);
  }
  start = () => {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    render(jsx(App, {}), root);
  };
});
beforeEach(async () => {
  log = [];
  start();
  await drawn();
  expect(log).toEqual([]);
});

test('an effect starts once, also when its part is drawn again before the next frame', async () => {
  to({ times: 1 });
  await drawn();
  await flush();
  expect(log).toEqual(['on a']);
  to({ on: false });
  await flush();
  expect(log).toEqual(['on a', 'off a']);
});

test('one that another takes the place of before the next frame is cleaned up', async () => {
  to({ id: 'b' });
  await drawn();
  await flush();
  expect(log).toEqual(['on a', 'off a', 'on b']);
  to({ id: 'c' });
  await flush();
  expect(log).toEqual(['on a', 'off a', 'on b', 'off b', 'on c']);
});

test('one does not start when its part is gone before the next frame', async () => {
  to({ on: false });
  await drawn();
  await flush();
  expect(log).toEqual([]);
});
