/** What the app keeps in the browser, in the database of a real Chrome: the drawings must be there again. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-shelf-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  await Bun.write(
    join(dir, 'page.ts'),
    `import * as shelves from ${from('shelf.ts')};
    import { openStore } from ${from('store.ts')};
    Object.assign(window, { ...shelves, openStore });`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const script = await built.outputs[0]?.text();
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) =>
      url.endsWith('.js')
        ? new Response(script, { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><script type="module" src="page.js"></script>', {
            headers: { 'content-type': 'text/html' },
          }),
  });
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
  });
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(dir, { recursive: true, force: true });
});

/** Begins with nothing kept. */
async function begin(): Promise<void> {
  await view.navigate(server.url.href);
  await view.evaluate(`(async () => {
    const all = await indexedDB.databases();
    await Promise.all(all.map(({ name }) => new Promise((done) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = request.onblocked = done;
    })));
  })()`);
  await view.navigate(server.url.href);
}
const run = <T>(code: string): Promise<T> =>
  view.evaluate<T>(`(async () => {
    const entry = (id, used = 1, more = {}) => ({ id, name: id + '.megu', used, unsaved: false, ...more });
    const names = (all) => all.map(({ name }) => name);
    ${code}
  })()`);

test('drawings are there again, the last one first, until they are dropped', async () => {
  await begin();
  await run(`const shelf = keptShelf();
    await shelf.write(entry('a', 1), 'one');
    await shelf.write(entry('b', 2), 'two');
    await shelf.history.add('a', { text: 'zero', name: 'a.megu' }, 1);`);
  await view.navigate(server.url.href);
  expect(
    await run<unknown>(`const shelf = keptShelf();
      const before = names(await shelf.list());
      const text = await shelf.read('a');
      const [version] = await shelf.history.list('a');
      const told = await shelf.history.read(version.key);
      await shelf.drop('a');
      return [before, text, told.text, names(await shelf.list()), await shelf.read('a') ?? null, (await shelf.history.list('a')).length];`),
  ).toEqual([['b.megu', 'a.megu'], 'one', 'zero', ['b.megu'], null, 0]);
});
test('a copy has a name of its own, and another name leaves the drawing as it is', async () => {
  await begin();
  expect(
    await run<unknown>(`const shelf = keptShelf();
      await shelf.write(entry('a'), 'one');
      await copied(shelf, entry('a'), (name) => 'Copy of ' + name);
      await renamed(shelf, entry('a'), ' New ');
      const all = await shelf.list();
      return Promise.all(all.map(async ({ id, name }) => [name, await shelf.read(id)])).then((found) => found.toSorted());`),
  ).toEqual([
    ['Copy of a.megu', 'one'],
    ['New.megu', 'one'],
  ]);
});
test('what an old app kept comes into the list once', async () => {
  await begin();
  expect(
    await run<unknown>(`const old = openStore('meguri', 'drafts');
      await old.write(new Map([['x', { name: 'x.drawio', text: 'old' }], ['bad', 3]]));
      const all = await keptShelf().list();
      const again = await keptShelf().list();
      return [names(all), names(again), await keptShelf().read('x'), await old.keys()];`),
  ).toEqual([['x.drawio'], ['x.drawio'], 'old', ['bad']]);
});
test('the list is there also when that old place cannot be read', async () => {
  await begin();
  expect(
    await run<unknown>(`await keptShelf().write(entry('a'), 'one');
      const { open } = indexedDB;
      IDBFactory.prototype.open = function (name, ...more) {
        if (name === 'meguri') throw new DOMException('no', 'UnknownError');
        return open.call(this, name, ...more);
      };
      return names(await keptShelf().list());`),
  ).toEqual(['a.megu']);
});
test('a database that the browser closed is opened again', async () => {
  await begin();
  expect(
    await run<unknown>(`const bases = [];
      const { transaction } = IDBDatabase.prototype;
      IDBDatabase.prototype.transaction = function (...given) {
        bases.push(this);
        return transaction.apply(this, given);
      };
      const shelf = keptShelf();
      await shelf.write(entry('a'), 'one');
      bases.forEach((base) => base.close());
      const isKept = await shelf.write(entry('b', 2), 'two');
      return [isKept, names(await shelf.list())];`),
  ).toEqual([true, ['b.megu', 'a.megu']]);
});
test('one that could not be opened is tried again', async () => {
  await begin();
  expect(
    await run<unknown>(`const { open } = indexedDB;
      let isFull = true;
      IDBFactory.prototype.open = function (...given) {
        if (isFull) {
          const failed = Object.assign(new EventTarget(), { error: new DOMException('no', 'QuotaExceededError') });
          setTimeout(() => failed.dispatchEvent(new Event('error')));
          return failed;
        }
        return open.apply(this, given);
      };
      const shelf = keptShelf();
      const first = await shelf.write(entry('a'), 'one');
      isFull = false;
      return [first, await shelf.write(entry('a'), 'one'), names(await shelf.list())];`),
  ).toEqual([false, true, ['a.megu']]);
});
test('what stands for a file and cannot be kept does not take the changes with it', async () => {
  await begin();
  expect(
    await run<unknown>(`const shelf = keptShelf();
      const place = { handle: { name: 'a.megu', getFile() {} }, changed: 1 };
      const kept = [
        await shelf.write(entry('a', 1, { place, unsaved: true }), 'mine'),
        await shelf.write(entry('b', 2, { place }), undefined),
      ];
      const all = await shelf.list();
      return [kept, names(all), all[0].place ?? null, await shelf.read('a')];`),
  ).toEqual([[true, true], ['a.megu'], null, 'mine']);
});
test('one drawing belongs to one window at a time', async () => {
  await begin();
  expect(
    await run<unknown>(`const [one, two] = [keptShelf(), keptShelf()];
      const letGo = await one.hold('a');
      const second = await two.hold('a');
      const other = await two.hold('b');
      letGo();
      await new Promise((done) => setTimeout(done, 20));
      return [typeof letGo, typeof second, typeof other, typeof (await two.hold('a'))];`),
  ).toEqual(['function', 'undefined', 'function', 'function']);
});
