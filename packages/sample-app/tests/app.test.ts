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
    button('Flows').click();
    await flush();
    named('Open: Approve an expense').click();
    await flush();
  };
  const lanes = (): string[] =>
    all('.lane').map(
      (lane) => `${lane.getAttribute('aria-label')}: ${lane.querySelectorAll('h4').length}`,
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
    const { rows, runs } = await again();
    expect(runs.filter(({ isReturned }) => isReturned)).toHaveLength(2);
    // The one that is through is kept in the database, beside the one that was there
    expect(Object.values(rows).map(({ length }) => length)).toEqual([3, 3, 10]);
  });

  const fill = (texts: readonly string[]): void =>
    all('.form input').forEach((field, i) => {
      if (field instanceof HTMLInputElement) field.value = texts[i] ?? '';
    });
  const titles = (): string[] => all('tbody th button').map(({ textContent }) => textContent);

  test('a board is just there, and its button keeps what is on it', async () => {
    const { again } = await start();
    named('Open: Add a member').click();
    await flush();
    expect(all('.page button').map(({ textContent }) => textContent)).toEqual([
      'Back to the list',
      'Edit',
      'Add',
    ]);
    button('Add').click();
    await flush();
    expect(one('.form [role="status"]').textContent).toBe('Some fields are not right yet.');
    fill(['Rin Abe', 'Sales']);
    button('Add').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in Members.');
    const { rows } = await again();
    expect(Object.values(rows).map(({ length }) => length)).toEqual([4, 3, 9]);
  });

  test('each part makes the others, and a flow goes without a board', async () => {
    await start();
    button('DB').click();
    await flush();
    button('New').click();
    await flush();
    expect(one('h2').textContent).toBe('New table');
    button('Add a field').click();
    await flush();
    expect(all('.columns > li').map((row) => row.getAttribute('aria-label'))).toEqual([
      'No.',
      'Name',
      'New field',
    ]);
    button('Make a board for it').click();
    await flush();
    // It is there to be edited, with a button that begins a flow of its own
    button('Done').click();
    await flush();
    fill(['First', 'More']);
    button('Go').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in New table.');
    button('Flows').click();
    await flush();
    expect(titles()).toEqual(['Approve an expense', 'Keep a member', 'New table']);
    named('Open: New table').click();
    await flush();
    button('Begin it here').click();
    await flush();
    fill(['Second', '']);
    button('Go').click();
    await waitFor(() => one('.form [role="status"]').textContent === 'Saved in New table.');
    expect(lanes()).toEqual(['Done: 2']);
    button('DB').click();
    await flush();
    button('Back to the list').click();
    await flush();
    expect(all('tbody tr').at(-1)?.textContent).toContain('2');
    expect(named('Delete: Members').hasAttribute('disabled')).toBe(true);
    expect(named('Delete: New table').hasAttribute('disabled')).toBe(false);
  });

  test('a table gets a dashboard in one press', async () => {
    await start();
    button('DB').click();
    await flush();
    named('Open: Members').click();
    await flush();
    button('Make a dashboard of it').click();
    await flush();
    button('Done').click();
    await flush();
    expect(one('h2').textContent).toBe('Dashboard: Members');
    const [first] = all('.shown');
    expect(first?.textContent).toContain('How many3');
    expect(all('.shown tbody tr')).toHaveLength(3);
  });

  test('a row of the database opens on a board, and the way back leads to the same place', async () => {
    await start();
    named('Open: Expenses at a glance').click();
    await flush();
    named('Open: Bus to a client').click();
    await flush();
    const heads = all('h2').filter((head) => head.closest('[hidden]') === null);
    expect(heads.map(({ textContent }) => textContent)).toEqual(['Claim an expense']);
    const said = all('dl').map(({ textContent }) => textContent);
    expect(said).toContain('What was it forBus to a client');
    expect(said).toContain('WhoMika Sato');
    button('Back').click();
    await flush();
    expect(one('h2').textContent).toBe('Expenses at a glance');
  });

  test('somebody comes into the organization, and the flows go on without it', async () => {
    await start();
    button('Organization').click();
    await flush();
    button('Add a person').click();
    await flush();
    expect(one('h2').textContent).toBe('New person');
    button('Back').click();
    await flush();
    expect(one('main').textContent).toContain('New person');
    button('Flows').click();
    await flush();
    named('Open: Approve an expense').click();
    await flush();
    expect(one('main').textContent).not.toContain('New person');
  });

  test('a new board and a new flow open to be edited at once', async () => {
    await start();
    button('New').click();
    await flush();
    expect(one('h2').textContent).toBe('New board');
    expect(all('.list button').map(({ textContent }) => textContent)).toContain('Button');
    button('Text').click();
    button('Button').click();
    await flush();
    const problem = 'Say which flow “Button” begins.';
    expect(one('.settings').textContent).toContain(problem);
    button('Make a flow that saves in the DB').click();
    await waitFor(() => !one('.settings').textContent.includes(problem));
    button('Done').click();
    await flush();
    expect(all('.form label').map(({ textContent }) => textContent)).toEqual(['Text']);
    button('Flows').click();
    await flush();
    button('New').click();
    await flush();
    expect(one('h2').textContent).toBe('New flow');
    expect(one('.settings').textContent).toContain('Choose the table to save in.');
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
    const count = `document.querySelectorAll('.lane h4').length`;
    const part = (at: number): string => `#part-tab-${['database', 'board', 'flow'][at] ?? ''}`;
    await view.navigate(page);
    await press('[aria-label="Open: Claim an expense"]');
    await seen(`document.querySelector('.form') !== null`, '1');
    await view.evaluate(`(() => {
      const [title, amount, day] = ['input[type=text], form input:not([type])', 'input[type=number]', 'input[type=date]'].map((one) => document.querySelector('form ' + one));
      title.value = 'Desk';
      amount.value = '20';
      day.value = '2026-12-01';
      document.querySelectorAll('form select').forEach((one) => { one.selectedIndex = 1; });
    })()`);
    await press('form button');
    // The next one can be filled in at once
    await seen(`document.querySelector('form input').value === ''`, '1');
    await seen(`document.querySelector('.form [role="status"]').textContent !== ''`, '1');
    await click(part(2));
    await press('[aria-label="Open: Approve an expense"]');
    await seen(`${count} === 5`, '1');
    // A table that is new in the drawing is in the list at once
    const listed = `document.querySelectorAll('tbody tr').length`;
    await click(part(0));
    await click('#view-tab-design');
    const add = `[...document.querySelectorAll('.editor button')].find((one) => one.textContent === 'Add a table')`;
    await seen(`${add}?.disabled === false`, `(${add}.click(), 1)`);
    await click('#view-tab-list');
    await seen(`${listed} === 4`, '1');
    await view.navigate(page);
    await click(part(0));
    await seen(`${listed} === 4`, '1');
  }, 60_000);
});
