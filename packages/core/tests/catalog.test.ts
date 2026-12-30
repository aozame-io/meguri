/** Catalogs of components: what is read from a published one, and what a drawing keeps of its parts. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { catalogAddress, openCatalog } from '../src/catalog/catalog';
import { catalogsIn, fromCatalog, partShape, propsOf, withProps } from '../src/catalog/placed';
import { takenBy } from '../src/catalog/read';
import { codeWith, givenIn } from '../src/catalog/snippet';
import { CatalogError, codeOf } from '../src/catalog/source';
import { argsOf, fitsAddress, propsFrom, propsText } from '../src/catalog/values';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram } from '../src/model';
import { ADDRESS, FILES, serveCatalog } from './catalogSamples';

setupDom();
let stop = (): void => undefined;
afterEach(() => {
  stop();
});
const opened = (files = FILES) => {
  const served = serveCatalog(files);
  ({ stop } = served);
  return { ...served, catalog: openCatalog(`${ADDRESS}?path=/story/parts-button--primary`) };
};
const problemOf = async (place: string): Promise<unknown> => {
  try {
    await openCatalog(place);
    return undefined;
  } catch (error) {
    return error instanceof CatalogError ? error.problem : error;
  }
};

test.each([
  ['https://a.example/ui/?path=/story/x#y', 'https://a.example/ui/'],
  ['https://a.example/ui/iframe.html?id=x', 'https://a.example/ui/'],
  [' a.example/ui ', 'https://a.example/ui/'],
  ['localhost:6006', 'http://localhost:6006/'],
  ['https://name:secret@a.example', 'https://a.example/'],
  ['data:text/html,x', undefined],
  ['file:///etc/passwd', undefined],
  ['', undefined],
])('the address %p is that of the catalog at %p', (typed, address) => {
  expect(catalogAddress(typed)).toBe(address);
});

describe('a published catalog', () => {
  test('lists its components, without what the sidebar hides', async () => {
    const { catalog } = opened();
    const { name, parts } = await catalog;
    expect(name).toBe('catalog');
    expect(parts).toEqual([
      {
        id: 'parts-button',
        name: 'Button',
        group: 'Parts',
        about: 'Starts an action.',
        stories: [
          { id: 'parts-button--primary', name: 'Primary' },
          { id: 'parts-button--danger', name: 'Danger' },
        ],
      },
      {
        id: 'pages-shop',
        name: 'Shop',
        group: 'Pages',
        stories: [{ id: 'pages-shop--default', name: 'Default' }],
      },
    ]);
  });
  test('says which props can be set, and what a story gives them', async () => {
    const catalog = await opened().catalog;
    const details = await catalog.details('parts-button');
    expect(details.props).toEqual([
      { name: 'label', kind: 'text', options: [], about: 'What happens' },
      { name: 'tone', kind: 'choice', options: ['plain', 'danger'], standard: 'plain' },
      { name: 'count', kind: 'number', options: [] },
      { name: 'disabled', kind: 'boolean', options: [], standard: false },
      { name: 'icon', kind: 'text', options: [] },
    ]);
    expect(details.stories.get('parts-button--danger')?.given).toEqual({
      label: 'Empty',
      tone: 'danger',
    });
    expect(codeOf(details, 'parts-button--primary', { label: 'Buy "it"', disabled: true })).toBe(
      `import { Button } from './Button';\n\n<Button\n  label={"Buy \\"it\\""} disabled\n/>`,
    );
    const set = { label: 'A', tone: 'gone', count: '1', old: 'x' };
    expect(takenBy(details, set)).toEqual({ label: 'A' });
  });
  test('a manifest leads to no other site', async () => {
    const { catalog, asked } = opened();
    const { details } = await catalog;
    expect(await details('pages-shop')).toMatchObject({ props: [] });
    expect(asked.filter((url) => !url.startsWith(ADDRESS))).toEqual([]);
  });
  test('without a manifest there are the parts alone', async () => {
    const { catalog } = opened({ 'index.json': FILES['index.json'] });
    const { parts, details } = await catalog;
    expect(parts).toHaveLength(2);
    expect(await details('parts-button')).toMatchObject({ props: [] });
  });
  test('a story is shown in a closed frame, and only one that there is', async () => {
    const catalog = await opened().catalog;
    const frame = catalog.show('parts-button--primary', { label: 'Buy now', disabled: true });
    if (!(frame?.element instanceof HTMLIFrameElement)) throw new Error('no frame');
    const { element } = frame;
    expect(element.src).toBe(
      `${ADDRESS}iframe.html?viewMode=story&id=parts-button--primary&embed=true&args=label:Buy%20now;disabled:!true`,
    );
    expect(element.title).toBe('Button: Primary');
    expect(element.getAttribute('sandbox')).toBe('allow-scripts allow-forms allow-same-origin');
    frame.set({});
    expect(element.src).not.toContain('args');
    expect(catalog.show('parts-button--gone', {})).toBeUndefined();
  });
  test('says why it cannot be opened', async () => {
    ({ stop } = serveCatalog({ 'index.json': { hello: 1 } }));
    expect(await problemOf(ADDRESS)).toBe('noCatalog');
    expect(await problemOf('https://elsewhere.example/')).toBe('unreachable');
    expect(await problemOf('ftp://a.example')).toBe('address');
  });
});
test('a catalog at the place of the page itself gets no way to reach it', async () => {
  const before = globalThis.fetch;
  const here = `${location.origin === 'null' ? 'http://localhost' : location.origin}/ui/`;
  const files = () => Promise.resolve(Response.json(FILES['index.json']));
  globalThis.fetch = Object.assign(files, { preconnect: before.preconnect });
  stop = () => {
    globalThis.fetch = before;
  };
  const catalog = await openCatalog(here);
  const frame = catalog.show('parts-button--primary', {});
  expect(frame?.element.getAttribute('sandbox')).toBe('allow-scripts allow-forms');
});

describe('the code of a story', () => {
  const VUE = '<template>\n  <Card :id="7" name="A &quot;b&quot;" :list="[1]" />\n</template>';
  test.each([
    [
      '<Button tone="a" quiet={false} size={2} on={fn()}>\n  Save it\n</Button>',
      { tone: 'a', quiet: false, size: 2, children: 'Save it' },
    ],
    ['<Button tone={x ? "a" : "}"} label=\'b\'><b>c</b></Button>', { label: 'b' }],
    ['<ButtonGroup label="x" /> <Button quiet {...rest} />', { quiet: true }],
    ['const All = (args) => <Sheet {...args} />', {}],
  ])('%p gives the component %p', (code, given) => {
    expect(givenIn(code, 'Button')).toEqual(given);
  });
  test('is written in the way of its framework', () => {
    expect(givenIn(VUE, 'Card')).toEqual({ id: 7, name: 'A "b"' });
    expect(codeWith(VUE, 'Card', { id: 8, name: 'C', open: false })).toBe(
      '<Card :id="8" name="C" :list="[1]" :open="false" />',
    );
    expect(codeWith('<Button>Save</Button>', 'Button', { children: 'A < b' })).toBe(
      '<Button>{"A < b"}</Button>',
    );
    expect(codeWith('<Sheet />', 'Button', {})).toBeUndefined();
  });
});

test('only what a catalog takes goes into its address', () => {
  const props = {
    label: 'カート',
    note: 'a: b',
    color: '#ff0000',
    size: 1.5,
    'a;b': 'x',
    open: false,
  };
  expect(argsOf(props)).toBe(
    `label:${encodeURIComponent('カート')};color:!hex(ff0000);size:1.5;open:!false`,
  );
  expect(fitsAddress('Add to cart!')).toBe(false);
});
test('props that a file has in another form are left out', () => {
  expect(propsFrom('{"a":1,"b":{"c":2},"d":null,"e":"f"}')).toEqual({ a: 1, e: 'f' });
  expect(propsFrom('[1]')).toEqual({});
  expect(propsFrom('{')).toEqual({});
  expect(propsText({ b: 1, a: 'x' })).toBe('{"a":"x","b":1}');
  expect(propsText({})).toBeUndefined();
});

test.each(['json', 'drawio'] as const)(
  'a file (%p) keeps the part and its props',
  async (format) => {
    const story = { id: 'parts-button--primary', name: 'Primary' };
    const shape = withProps(
      partShape({ catalog: ADDRESS, name: 'Button', group: 'Parts', story }),
      {
        label: 'カートに"入れる"',
        disabled: true,
      },
    );
    const fresh = newDiagram();
    const pages = fresh.pages.map((page) => ({
      ...page,
      things: [...page.things, { ...shape, parent: page.things[0]?.id }],
    }));
    const read = await readDiagram(writeDiagram({ ...fresh, format, pages }));
    expect(catalogsIn(read)).toEqual([ADDRESS]);
    const found = read.pages[0]?.things.find((thing) => thing.kind === 'shape');
    expect(found && fromCatalog(found)).toEqual({
      catalog: ADDRESS,
      story: story.id,
      props: { label: 'カートに"入れる"', disabled: true },
    });
    expect(found && propsOf(withProps(found, {}))).toEqual({});
  },
);
