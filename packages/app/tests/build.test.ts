/** The files that go on the site, the service worker that keeps them, and the start of the page. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { FinishOptions } from '@okeru/pwa/finish';
import { newDiagram, readDiagram } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import { LANGUAGES } from '../../meguri/src/languages';
import { buildApp, neededBy } from '../build';
import { manifest } from '../manifest';
import { formOf, savedName } from '../src/format';
import { languageOf, wordsIn } from '../src/words';
import { drawing } from './fakes';

let out: string;
let files: string[];
beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'meguri-app-'));
  await buildApp(out);
  files = await readdir(out);
});
afterAll(() => rm(out, { recursive: true, force: true }));

test('everything the page and the manifest name is there, by a relative path', async () => {
  const page = await Bun.file(join(out, 'index.html')).text();
  const made = (await Bun.file(join(out, 'manifest.webmanifest')).json()) as NonNullable<
    FinishOptions['manifest']
  >;
  const icons = made.icons ?? [];
  const named = [
    ...Array.from(page.matchAll(/(?:src|href)="([^"]+)"/gu), ([, path]) => path ?? ''),
    ...icons.map(({ src }) => src),
  ];
  ['manifest.webmanifest', 'favicon.ico', 'apple-touch-icon.png'].forEach((path) => {
    expect(named).toContain(path);
  });
  named.forEach((path) => {
    expect(path).not.toMatch(/^(?:\/|[a-z]+:)/u);
    expect(files).toContain(path.replace('./', ''));
  });
  expect(made).toMatchObject(manifest);
  const kinds = icons.map(({ sizes, purpose = 'any' }) => `${sizes ?? ''} ${purpose}`);
  expect(kinds.toSorted()).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
});

/** The file with the words of the editor in each language. */
async function wordFiles(): Promise<ReadonlyMap<string, string>> {
  const scripts = files.filter((file) => /^part-.*\.js$/u.test(file));
  const codes = await Promise.all(scripts.map((file) => Bun.file(join(out, file)).text()));
  return new Map(
    Object.entries(LANGUAGES).map(([name, { leads }]) => [
      name,
      scripts.find((_, i) => codes[i]?.includes(leads) === true) ?? '',
    ]),
  );
}

test('the words of each language are in a file of their own, none of them there at the start', async () => {
  const main = files.find((file) => /^main-.*\.js$/u.test(file)) ?? '';
  const needed = await neededBy(out, main);
  const byLanguage = await wordFiles();
  const own = [...byLanguage.values()];
  expect(new Set(own).size).toBe(3);
  expect(own.filter((file) => file === '' || needed.has(file))).toEqual([]);
});

test('the app starts with little to load', async () => {
  const main = files.find((file) => /^main-.*\.js$/u.test(file)) ?? '';
  // All of them: code that moves from one file into another one that is loaded at once makes nothing smaller
  const needed = [...(await neededBy(out, main))];
  const byLanguage = await wordFiles();
  const sizes = [...byLanguage.values()].map((file) => Bun.file(join(out, file)).size);
  const styles = files.filter((file) => file.endsWith('.css'));
  expect(styles).toHaveLength(1);
  const size = [...needed, ...styles].reduce(
    (sum, file) => sum + Bun.file(join(out, file)).size,
    Math.max(...sizes),
  );
  expect(needed.length).toBeGreaterThan(1);
  // It is 1,917,000, of which 204,000 are styles. 100,000 more take about 0.04 s on a slow phone. What is large is
  // loaded when it is used, with what it takes from `@meguri-dev/core/later`. It helps only for what shares little with the
  // rest: with the writer of PowerPoint files behind an `import()`, the sum was 35,000 larger. Of the
  // words of the editor only one language is loaded (the condition in build.ts), the longest counts here.
  // The parts of Najimu bring their own styles: `@najimu/ui/styles.css` would bring 160,000 a second time
  expect(size).toBeLessThan(1_925_000);
});

test('the page asks at once for all that the start needs, and for nothing else', async () => {
  const page = await Bun.file(join(out, 'index.html')).text();
  const main = files.find((file) => /^main-.*\.js$/u.test(file)) ?? '';
  const needed = [...(await neededBy(out, main))];
  const asked = Array.from(
    page.matchAll(/rel="modulepreload" href="\.\/([^"]+)"/gu),
    ([, file]) => file ?? '',
  );
  expect([main, ...asked].toSorted()).toEqual(needed.toSorted());
  // The words in each language, of which a small script asks for those of the reader
  const words = /const files = (?<files>\{[^}]+\})/u.exec(page)?.groups?.['files'] ?? '';
  const byLanguage = [...(await wordFiles())].map(([name, file]) => [name, `./${file}`]);
  expect(JSON.parse(words)).toEqual(Object.fromEntries(byLanguage));
  // The style sheet holds back what comes after it
  expect(page.indexOf('id="start"')).toBeWithin(1, page.indexOf('rel="stylesheet"'));
});

test('what draws formulas is in a file of its own, and its license is there', async () => {
  const parts = files.filter((file) => file.startsWith('part-'));
  expect(parts.some((file) => Bun.file(join(out, file)).size > 1_000_000)).toBe(true);
  const licenses = await Bun.file(join(out, 'licenses.txt')).text();
  expect(licenses).toContain('Apache License');
  expect(licenses).toContain('Jason Miller');
});

test('what shows a PDF is not loaded at the start, and nothing that runs its scripts is there', async () => {
  const main = files.find((file) => /^main-.*\.js$/u.test(file)) ?? '';
  const needed = [...(await neededBy(out, main))];
  const codes = await Promise.all(needed.map((file) => Bun.file(join(out, file)).text()));
  expect(codes.some((code) => code.includes('pdf.worker'))).toBe(false);
  expect(files.some((file) => file.startsWith('pdf.worker'))).toBe(true);
  const beside = await Array.fromAsync(new Bun.Glob('**/*').scan({ cwd: join(out, 'pdf') }));
  expect(beside).toContain('cmaps/UniJIS-UTF16-H.bcmap');
  expect(beside.filter((name) => name.includes('quickjs'))).toEqual([]);
  // Not everybody opens one that needs them: they are fetched when it does
  expect(await Bun.file(join(out, 'sw.js')).text()).not.toContain('bcmap');
  expect(await Bun.file(join(out, 'licenses.txt')).text()).toContain('PDF.js');
});

test('the logos of AWS are not loaded at the start, and their license is there', async () => {
  const main = files.find((file) => /^main-.*\.js$/u.test(file)) ?? '';
  const needed = await neededBy(out, main);
  const scripts = files.filter((file) => file.endsWith('.js') && file !== 'sw.js');
  const codes = await Promise.all(scripts.map((file) => Bun.file(join(out, file)).text()));
  const withLogos = scripts.filter((_, i) => codes[i]?.includes('simple-storage-service') === true);
  expect(withLogos.length).toBeGreaterThan(0);
  expect(withLogos.filter((file) => needed.has(file))).toEqual([]);
  const licenses = await Bun.file(join(out, 'licenses.txt')).text();
  expect(licenses).toContain('Attribution-NoDerivs 2.0');
});

test('the service worker keeps what the app needs without a network', async () => {
  const worker = await Bun.file(join(out, 'sw.js')).text();
  const needed = files.filter((file) => /^(?:main-|part-).*\.(?:js|css)$/u.test(file));
  expect(needed.length).toBeGreaterThan(2);
  needed.forEach((file) => {
    expect(worker).toContain(`"./${file}"`);
  });
  // A file that okeru finds too heavy is kept only after it was used
  expect(worker).not.toContain('"later":true');
});

test('the same source gives the same build, so that nothing is fetched anew for nothing', async () => {
  const before = await Bun.file(join(out, 'sw.js')).text();
  await buildApp(out);
  expect(await Bun.file(join(out, 'sw.js')).text()).toBe(before);
});

test('the name of a file says its form, and a picture gets a file beside it', async () => {
  expect(
    ['a.megu', 'a.drawio', 'A.XML', 'a.flow.json', 'a.json', 'a.drawio.svg', 'a.png', 'a'].map(
      formOf,
    ),
  ).toEqual(['json', 'drawio', 'drawio', 'flow', undefined, undefined, undefined, undefined]);
  const own = newDiagram('One');
  const theirs = await readDiagram(drawing('One'));
  expect(['a.megu', 'a.drawio', '図'].map((name) => savedName(name, own))).toEqual([
    'a.megu',
    'a.drawio',
    '図.megu',
  ]);
  expect(['a.drawio.svg', 'v1.2.svg'].map((name) => savedName(name, theirs))).toEqual([
    'a.drawio',
    'v1.2.drawio',
  ]);
});

test('the first language of the reader that we have', () => {
  expect(languageOf(['fr', 'ja-JP', 'en'])).toBe('ja');
  expect(languageOf(['zh-CN'])).toBe('zh-Hans');
  expect(languageOf(['fr'])).toBe('en');
  expect(wordsIn('ja').save).toBe('保存');
});

describe('the page', () => {
  setupDom('<div id="app"></div>');
  test('starts the app', async () => {
    await import('../src/main');
    await flush();
    expect(document.querySelector('#app h1')).not.toBeNull();
    expect(document.documentElement.lang).toBe('en');
  });
});
