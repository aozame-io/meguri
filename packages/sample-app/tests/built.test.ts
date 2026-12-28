/** The app as it is built, in a real Chrome with the store of the browser. */
import { afterAll, beforeAll, describe, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { buildSample } from '../build';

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
    const part = (at: number): string => `a[href="#/${['database', 'board', 'flow'][at] ?? ''}"]`;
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
    // It is assigned to the team lead, and who uses the app is somebody else
    await click(part(1));
    await press('[aria-label="Open: Progress: Expenses"]');
    await press('[aria-label="Open: Desk"]');
    await seen(`document.querySelector('.form').textContent.includes('Team lead')`, '1');
    const fields = `document.querySelector('tbody td')?.textContent`;
    await click(part(0));
    // The drawing is there to look at
    await click('#view-tab-design');
    await seen(`document.querySelector('.room svg, .room canvas') !== null`, '1');
    await click('#view-tab-list');
    await seen(`${fields} === '3'`, `(document.querySelector('tbody th a').click(), 1)`);
    await click('#view-tab-edit');
    const named = (text: string) =>
      `[...document.querySelectorAll('button, a')].find((one) => one.textContent === '${text}')`;
    await seen(`${named('Add a field')} !== undefined`, `(${named('Add a field')}.click(), 1)`);
    // It waits for a press, also when the page was left before
    await seen(`${named('Look at the changes')} !== undefined`, '1');
    await Bun.sleep(300);
    await view.navigate(page);
    await click(part(0));
    await seen(`${fields} === '3'`, '1');
    await seen(
      `${named('Look at the changes')} !== undefined`,
      `(${named('Look at the changes')}.click(), 1)`,
    );
    // With code it can be applied only after a trial that worked
    const code = named('Move the data with JavaScript');
    await seen(`${code} !== undefined`, `(${code}.click(), 1)`);
    const isOff = `${named('Apply')}?.disabled`;
    await seen(`${isOff} === true`, `(${named('Try it on a copy')}.click(), 1)`);
    await seen(`${isOff} === false`, `(${named('Apply')}.click(), 1)`);
    await seen(`document.querySelector('#view-tab-list') !== null`, '1');
    await click('#view-tab-list');
    await seen(`${fields} === '4'`, '1');
    await view.navigate(page);
    await click(part(0));
    await seen(`${fields} === '4'`, '1');
  }, 60_000);
});
