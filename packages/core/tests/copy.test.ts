/** A catalog from a folder or an archive on this computer: what is found, and how its files are made ready. */
import { expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { copyName, copyOf, filesInZip, openCopy } from '../src/catalog/copy';
import { catalogIn, readyFiles, rewritten } from '../src/catalog/copyFiles';
import { CatalogError } from '../src/catalog/source';
import { archiveOf } from '../src/draw/exports';
import { DiagramError } from '../src/file/error';
import { MOST } from '../src/outside';
import { BUILT, inFolder } from './copySamples';

setupDom();

const files = new Map(
  ['index.json', 'iframe.html', 'a.js', 'lib/b c.js', 'dot.svg'].map((path) => [
    path,
    new Blob(['x']),
  ]),
);
const HERE = 'https://catalog.invalid/';

test.each([
  ['import{a}from"../a.js";', `import{a}from"${HERE}a.js";`],
  ["import '../a.js'", `import '${HERE}a.js'`],
  ['await import(`./b%20c.js`)', `await import(\`${HERE}lib/b%20c.js\`)`],
  ['import(/* @vite-ignore */ "/a.js")', `import(/* @vite-ignore */ "${HERE}a.js")`],
  [
    'window.location.search+e?.location?.href+location.pathname',
    '__at(window.location).search+__at(e?.location)?.href+__at(location).pathname',
  ],
])('%s in a script names what the frame has', (text, wanted) => {
  expect(rewritten(text, 'lib/main.js', files)).toBe(wanted);
});
test.each([
  ['import"./gone.js";import"react";import"//elsewhere.example/a.js"'],
  ['const from="./a.jsx"'],
  ['location.reload();location.hash+mylocation.search+location.searching'],
])('%s in a script stays as it is', (text) => {
  expect(rewritten(text, 'main.js', files)).toBe(text);
});
test('a script knows where it would be', () => {
  expect(
    rewritten('new URL("dot.svg",import.meta.url).href;import.meta.url', 'lib/b c.js', files),
  ).toBe(`const __here="${HERE}lib/b%20c.js";new URL(__file("dot.svg",__here)).href;__here`);
});
test('a picture of a style is written into it', async () => {
  const { files: ready } = await readyFiles(
    new Map([
      [
        'a/b.css',
        new Blob([`x{background:url(../dot.svg)}y{src:url('gone.woff2')}z{fill:url(#a)}`]),
      ],
      ['dot.svg', new Blob(['<svg/>'], { type: 'image/svg+xml' })],
    ]),
  );
  expect(await ready.get('a/b.css')?.text()).toBe(
    `x{background:url("data:image/svg+xml;base64,PHN2Zy8+")}y{src:url('gone.woff2')}z{fill:url(#a)}`,
  );
});

test.each([[''], ['catalog-static/'], ['work/shop/dist/']])(
  'the catalog is found in %p',
  (folder) => {
    const found = catalogIn(new Map([...inFolder(folder), ['notes.txt', new Blob()]]));
    expect(found?.files.has('assets/main.js')).toBe(true);
    expect(found?.files.has('assets/main.js.map')).toBe(false);
    expect(found?.files.size).toBe(Object.keys(BUILT).length - (folder === '' ? 0 : 1));
    expect(found?.files.get('assets/main.js')?.type).toStartWith('text/javascript');
  },
);
test('of several catalogs it is the one nearest to the top', () => {
  const found = catalogIn(new Map([...inFolder('a/b/old/'), ...inFolder('a/new/')]));
  expect(found?.folder).toBe('a/new');
});

test('is opened with its parts, their props and its own name', async () => {
  const copy = await copyOf(inFolder('dist/'));
  expect(copy).toMatchObject({ name: 'Our & parts', address: 'catalog:Our%20%26%20parts' });
  expect(copyName(copy.address)).toBe('Our & parts');
  const { address, parts, details, show } = await openCopy(copy);
  expect(address).toBe(copy.address);
  expect(parts.map(({ name }) => name)).toEqual(['Button', 'Shop']);
  const { props } = await details('parts-button');
  expect(props.map(({ name }) => name)).toContain('tone');
  const { element } = show('parts-button--primary', {}) ?? {};
  expect(element?.getAttribute('sandbox')).toBe('allow-scripts allow-forms');
  expect(show('parts-button--gone', {})).toBeUndefined();
});
test.each([
  ['Storybook', 'my-parts'],
  ['@storybook/react - Storybook', 'my-parts'],
  ['', 'my-parts'],
  ['Shop', 'Shop'],
])('with the title %p it is called %p', async (title, name) => {
  const built = { ...BUILT, 'index.html': `<title>${title}</title>` };
  const copy = await copyOf(inFolder('work/my-parts/', built));
  expect(copy.name).toBe(name);
});
test('an archive is as good as a folder', async () => {
  const given = [...inFolder('Dist/')].map(([name, file]) => ({ name, file }));
  const unpacked = await filesInZip(await archiveOf(given));
  expect([...unpacked.keys()]).toEqual(given.map(({ name }) => name));
  const copy = await copyOf(unpacked);
  expect(copy.name).toBe('Our & parts');
});
test.each([
  ['nothing', {}],
  ['another folder', { 'index.html': 'x', 'main.js': 'y' }],
  ['no stories', { 'index.json': '{"hello":1}', 'iframe.html': 'x' }],
  ['a broken list', { 'index.json': '{', 'iframe.html': 'x' }],
])('%s is no catalog', async (_name, built) => {
  const problem = await copyOf(inFolder('a/', built)).catch((error: unknown) => error);
  expect(problem).toBeInstanceOf(CatalogError);
  expect(problem).toMatchObject({ problem: 'noCatalog' });
});
test('a folder of more files than a catalog can have is too large', async () => {
  const many = Array.from(
    { length: MOST.files + 1 },
    (_none, at) => [`a/${at}.js`, new Blob()] as const,
  );
  const found = new Map([...inFolder('a/', BUILT), ...many]);
  const problem = await copyOf(found).catch((error: unknown) => error);
  expect(problem).toBeInstanceOf(DiagramError);
  expect(problem).toMatchObject({ isTooLarge: true });
});
test.each([
  ['https://a.example/', undefined],
  ['catalog:Shop', 'Shop'],
  ['catalog:100%', '100%'],
])('the name in %p is %p', (address, name) => {
  expect(copyName(address)).toBe(name);
});
