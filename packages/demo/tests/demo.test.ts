/** The demo as it is built: one file that needs no server, opened in a real Chrome as a double-click opens it. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { buildDemo } from '../build';
import { drawingsIn, screenListIn, screensIn } from '../src/drawings';
import { languageOf, wordsIn, type Language } from '../src/words';

warmChrome();

let out: string;
let view: Bun.WebView;
beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'meguri-demo-'));
  await buildDemo(out);
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
    width: 1280,
    height: 800,
  });
}, 60_000);
afterAll(async () => {
  view.close();
  await rm(out, { recursive: true, force: true });
});
const { seen, click } = handsOn(() => view);

test('is one file, which names no other and has the license of Preact', async () => {
  expect(await readdir(out)).toEqual(['index.html']);
  const page = await Bun.file(join(out, 'index.html')).text();
  expect(page).toContain('Jason Miller');
  expect(page.match(/<\/script/giu)).toHaveLength(1);
  // The script has the HTML of the pages that are made of a drawing in it, as text
  const outside = page.replace(/(<script type="module">).*(<\/script>)/su, '$1$2');
  expect(outside.length).toBeLessThan(page.length);
  expect(outside).not.toMatch(/<(?:script|link)[^>]*(?:src|href)="(?!data:)/u);
});

test('opens from the disk, keeps what was drawn in each tab, and lets the screens be tried', async () => {
  await view.navigate(pathToFileURL(join(out, 'index.html')).href);
  const shapes = `document.querySelectorAll('[data-thing]').length`;
  await seen(`${shapes} > 8`, '1');
  await click('[role="tab"]:nth-of-type(3)');
  await seen(`${shapes} === 0`, '1');
  await click('[aria-label="Rectangle"]');
  await seen(`${shapes} === 1`, '1');
  await click('[role="tab"]:nth-of-type(2)');
  await seen(`document.body.textContent.includes('Dark roast')`, '1');
  await click('[role="tab"]:nth-of-type(3)');
  await seen(`${shapes} === 1`, '1');
}, 30_000);

describe.each<Language>(['en', 'ja', 'zh-Hans'])('in %s', (language) => {
  const words = wordsIn(language);
  test('each drawing has its shapes, and each screen of the list is there', async () => {
    const { flow, screens, empty } = await drawingsIn(words);
    const count = (diagram: typeof flow, kind: string): number =>
      diagram.pages.flatMap(({ things }) => things).filter((thing) => thing.kind === kind).length;
    expect([count(flow, 'shape'), count(flow, 'line')]).toEqual([7, 6]);
    // Three screens, and the buttons on the two that lead on
    expect([count(screens, 'shape'), count(screens, 'line')]).toEqual([5, 2]);
    expect(count(empty, 'shape')).toBe(0);
    expect(screenListIn(words)).toHaveLength(3);
    expect(screensIn(words)('no-such-screen')).toBeUndefined();
  });
});

test('the language is the first of the reader’s that there is', () => {
  expect(languageOf(['fr-FR', 'zh-TW', 'ja'])).toBe('zh-Hans');
  expect(languageOf(['fr'])).toBe('en');
});
