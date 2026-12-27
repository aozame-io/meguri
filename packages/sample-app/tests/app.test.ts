/** The app with a store of the test, and as it is built, in a real Chrome with the store of the browser. */
import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { flush, setupDom, waitFor } from '../../../tests/dom';
import { handsOn } from '../../../tests/handsOn';
import { all, clear, draw, named, one } from '../../../tests/stage';
import { buildSample } from '../build';
import { memoryStore } from './memoryStore';

describe('with any store', () => {
  setupDom();
  afterEach(clear);
  const start = async () => {
    const [{ App }, { load }] = await Promise.all([import('../src/app'), import('../src/useKept')]);
    const { store, state } = memoryStore();
    draw(App, { store, loaded: await load(store) });
    await flush();
    return { store, state, again: () => load(store) };
  };
  const button = (text: string): HTMLElement => {
    const found = all('button').find(({ textContent }) => textContent === text);
    if (found === undefined) throw new Error(`no button ${text}`);
    return found;
  };
  const follow = async (): Promise<void> => {
    button('Workflow').click();
    await flush();
  };
  const lanes = (): string[] =>
    all('.lane').map(
      (lane) => `${lane.getAttribute('aria-label')}: ${lane.querySelectorAll('h3').length}`,
    );

  test('a card goes on when it is approved, and comes back when it is sent back', async () => {
    const { again } = await start();
    await follow();
    const first = ['Sent back: 1', 'Waits for Team lead: 1', 'Waits for Director: 1', 'Done: 1'];
    expect(lanes()).toEqual(first);
    named('Open: Train to Osaka').click();
    await flush();
    button('Approve as Director').click();
    await waitFor(() => one('[role="status"]').textContent === 'Done');
    button('Back').click();
    await flush();
    expect(lanes().slice(2)).toEqual(['Waits for Director: 0', 'Done: 2']);
    named('Open: Book on type').click();
    await flush();
    button('Send back').click();
    await waitFor(() => one('[role="status"]').textContent === 'Sent back');
    const { rows } = await again();
    const kept = Object.values(rows).flat();
    expect(kept.filter(({ isReturned }) => isReturned)).toHaveLength(2);
  });

  test('says so when the store fails, and shows what it still has', async () => {
    const { state } = await start();
    await follow();
    const hasFailed = (): boolean => one('main').textContent.includes('could not be kept');
    const told = spyOn(console, 'error').mockImplementation(() => undefined);
    state.isBroken = true;
    named('Open: Train to Osaka').click();
    await flush();
    button('Approve as Director').click();
    await waitFor(() => hasFailed());
    await flush();
    expect(one('[role="status"]').textContent).toBe('Waits for Director');
    state.isBroken = false;
    button('Approve as Director').click();
    await waitFor(() => !hasFailed());
    expect(one('[role="status"]').textContent).toBe('Done');
    told.mockRestore();
  });
});

describe('as it is built', () => {
  warmChrome();
  let out: string;
  let view: Bun.WebView;
  let server: Bun.Server<undefined>;
  beforeAll(async () => {
    out = await mkdtemp(join(tmpdir(), 'meguri-sample-'));
    await buildSample(out);
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url);
        return new Response(Bun.file(join(out, pathname === '/' ? 'index.html' : pathname)));
      },
    });
    const path = process.env['BUN_CHROME_PATH'];
    const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
    view = new Bun.WebView({
      backend:
        path === undefined || path === ''
          ? { type: 'chrome', url: false, argv }
          : { type: 'chrome', url: false, path, argv },
      width: 1280,
      height: 900,
    });
  }, 60_000);
  afterAll(async () => {
    view.close();
    await server.stop(true);
    await rm(out, { recursive: true, force: true });
  });
  const { seen, click, press } = handsOn(() => view);

  test('keeps in the browser what is filled in and what is drawn', async () => {
    const page = `${server.url.href}?lang=en`;
    const count = `document.querySelectorAll('.lane h3').length`;
    await view.navigate(page);
    await seen(`document.querySelector('form')`, '1');
    await view.evaluate(`(() => {
      const [title, amount] = ['input[type=text], form input:not([type])', 'input[type=number]'].map((one) => document.querySelector('form ' + one));
      title.value = 'Desk';
      amount.value = '20';
      document.querySelectorAll('form select').forEach((one) => { one.selectedIndex = 1; });
    })()`);
    await press('form [type="submit"]');
    // The next one can be filled in at once
    await seen(`document.querySelector('form input').value === ''`, '1');
    await press('.page .page [role="status"] button');
    await seen(`${count} === 5`, '1');
    // A table that is new in the drawing has a form at once
    await click('[role="tab"]:nth-of-type(1)');
    await click('[aria-label="Database table"]');
    const tables = `document.querySelectorAll('main .page label option').length`;
    await click('#part-flow, [role="tab"]:nth-of-type(3)');
    await seen(`${tables} === 4`, '1');
    await view.navigate(page);
    await seen(`${tables} === 4`, '1');
    await click('[role="tab"]:nth-of-type(3)');
    await seen(`${count} === 5`, '1');
  }, 60_000);
});
