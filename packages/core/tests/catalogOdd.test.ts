/** Catalogs and files that are not as they should be: nothing in them may stop the editor, or get further than it should. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { openCatalog } from '../src/catalog/catalog';
import { catalogsIn, fromCatalog, partShape, withProps, withStory } from '../src/catalog/placed';
import { detailsIn, partsIn, refIn } from '../src/catalog/read';
import { codeWith, givenIn } from '../src/catalog/snippet';
import {
  argsOf,
  propsFrom,
  propsText,
  type Props,
  fitsAddress,
  isNarrow,
} from '../src/catalog/values';
import { newDiagram, type Diagram, type Shape } from '../src/model';
import { ADDRESS, FILES, serveCatalog } from './catalogSamples';

setupDom();
let stop = (): void => undefined;
afterEach(() => {
  stop();
});

describe('an index', () => {
  test.each([[undefined], [null], ['text'], [[]], [{}], [{ entries: [] }], [{ entries: null }]])(
    '%p is none of a catalog',
    (index) => {
      expect(partsIn(index, undefined)).toBeUndefined();
    },
  );
  test('entries in another form are passed over, and the others are listed', () => {
    const whole = { id: 'a--b', title: 'A', name: 'B', type: 'story', tags: ['dev'] };
    const entries = {
      1: null,
      2: 'text',
      3: { ...whole, id: 7 },
      4: { ...whole, title: undefined },
      5: { ...whole, type: 'docs' },
      6: { ...whole, id: 'a--test', subtype: 'test' },
      7: whole,
      // An older catalog has no tags, and a story may have no name
      8: { id: 'a--c', title: 'A', type: 'story' },
    };
    expect(partsIn({ entries }, 'no manifest')).toEqual([
      {
        id: 'a',
        name: 'A',
        group: '',
        stories: [
          { id: 'a--b', name: 'B' },
          { id: 'a--c', name: 'a--c' },
        ],
      },
    ]);
  });
  test('titles with spaces and many levels give the name and the group', () => {
    const entries = {
      1: { id: 'x--y', title: ' Shop / Forms / Field ', name: 'Y', type: 'story' },
    };
    expect(partsIn({ entries }, undefined)).toMatchObject([
      { name: 'Field', group: 'Shop / Forms' },
    ]);
  });
});

describe('what a catalog says about a part', () => {
  test.each([[undefined], [null], [[]], ['x'], [{ components: { a: 3 } }]])(
    '%p says nothing',
    (file) => {
      expect(detailsIn('a', file, file)).toEqual({
        name: '',
        props: [],
        imports: [],
        stories: new Map(),
      });
    },
  );
  test('without types, the props are those that the stories set', () => {
    const stories = {
      'a--b': { snippet: '<A label="x" size={2} open={false} className="y" />' },
      'a--c': {},
    };
    const { props } = detailsIn('a', undefined, { components: { a: { name: 'A', stories } } });
    expect(props.map(({ name, kind }) => [name, kind])).toEqual([
      ['label', 'text'],
      ['size', 'number'],
      ['open', 'boolean'],
    ]);
  });
  test('a type with nothing to choose from gets no field', () => {
    const kinds = {
      none: { type: { name: 'enum', value: [] } },
      odd: { type: { name: 'enum', value: 'x' } },
      list: { type: { name: 'string[]', raw: 'string[]' } },
      maybe: { type: { name: 'other', raw: 'string | undefined' } },
      nothing: null,
    };
    const file = { components: { a: { reactDocgenTypescript: { props: kinds } } } };
    expect(detailsIn('a', file, undefined).props.map(({ name }) => name)).toEqual(['maybe']);
  });
  test('the place of a file is a text, or there is none', () => {
    const at = ($ref: unknown): unknown => ({ components: { a: { docgen: { $ref } } } });
    expect(refIn(at('../x.json#/components/a'), 'a', 'docgen')).toBe('../x.json');
    expect(refIn(at(3), 'a', 'docgen')).toBeUndefined();
    expect(refIn(at('x.json'), 'b', 'docgen')).toBeUndefined();
  });
  test('a file that did not come is asked for again', async () => {
    const served = serveCatalog();
    ({ stop } = served);
    const catalog = await openCatalog(ADDRESS);
    const answers = globalThis.fetch;
    globalThis.fetch = Object.assign(() => Promise.reject(new TypeError('away')), {
      preconnect: answers.preconnect,
    });
    await expect(catalog.details('parts-button')).rejects.toMatchObject({ problem: 'unreachable' });
    globalThis.fetch = answers;
    const { props } = await catalog.details('parts-button');
    expect(props).toHaveLength(5);
    const before = served.asked.length;
    await catalog.details('parts-button');
    expect(served.asked).toHaveLength(before);
  });
  test('nobody who is asked learns who asks', async () => {
    const answers: (RequestInit | undefined)[] = [];
    const before = globalThis.fetch;
    globalThis.fetch = Object.assign(
      (_: unknown, init?: RequestInit) => {
        answers.push(init);
        return Promise.resolve(Response.json(FILES['index.json']));
      },
      { preconnect: before.preconnect },
    );
    stop = () => {
      globalThis.fetch = before;
    };
    await openCatalog(ADDRESS);
    expect(answers).toHaveLength(2);
    answers.forEach((init) => {
      expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    });
  });
});

describe('the code of a story', () => {
  test.each([
    ['<Button'],
    ['<Button label='],
    ['<Button label={'],
    ['<Button label="x'],
    ['<Button>never closed'],
    ['<Button label={"}"'],
    ['< Button />'],
    [''],
  ])('%p, which breaks off, gives nothing and does not throw', (code) => {
    expect(givenIn(code, 'Button')).toEqual({});
    expect(codeWith(code, 'Button', { label: 'x' })).toBeUndefined();
  });
  const TEXTS = [
    'plain',
    'カートに入れる',
    'a "b" \'c\'',
    'a < b && c > d',
    '{braces} and `ticks`',
    String.raw`back\slash`,
    'two\nlines',
    '&quot; as it is',
    '',
  ];
  test.each(TEXTS)('%j comes back as it was set', (text) => {
    const code = codeWith('<Button label="x" />', 'Button', { label: text }) ?? '';
    expect(givenIn(code, 'Button')).toEqual({ label: text });
  });
  test.each(TEXTS.filter((text) => !text.includes('\n')))('%j comes back from Vue, too', (text) => {
    const code = codeWith('<template><A label="x" /></template>', 'A', { label: text }) ?? '';
    expect(givenIn(code, 'A')).toEqual({ label: text });
  });
  test('a prop that is added stands behind the others, and what is not plain stays', () => {
    expect(codeWith('<A list={[1, { b: 2 }]} {...rest} />', 'A', { open: false, size: 2 })).toBe(
      '<A list={[1, { b: 2 }]} {...rest} open={false} size={2} />',
    );
  });
  test('only the element that was asked for is changed', () => {
    const code = '<Box label="a"><Button label="b" /><Button label="c" /></Box>';
    expect(codeWith(code, 'Button', { label: 'd' })).toBe('<Button label="d" />');
  });
});

describe('props', () => {
  test('a name out of a file reaches nothing but the props', () => {
    const props = propsFrom('{"__proto__":"x","constructor":"y","a":1e999,"b":-0.5}');
    expect(Object.getPrototypeOf(props)).toBe(Object.prototype);
    expect(Object.keys(props).toSorted()).toEqual(['__proto__', 'b', 'constructor']);
  });
  test.each<[Props, string]>([
    [{ 'a&b': 'x' }, ''],
    [{ '': 'x' }, ''],
    [{ a: 'x&id=other' }, ''],
    [{ a: 'x;b:y' }, ''],
    [{ a: '<script>' }, ''],
    [{ a: '#ff000g' }, ''],
    [{ a: '#abc', b: '', c: -2.5 }, 'a:!hex(abc);b:;c:-2.5'],
  ])('%j cannot say more in an address than %p', (props, args) => {
    expect(argsOf(props)).toBe(args);
  });
  test.each([
    ['カートに入れる。「全部」！', false],
    ['加入购物车', false],
    ['Größe é ١٢', false],
    ['全角　スペース〜', false],
    ['Add 2 to-the_cart', true],
    ['', true],
  ])('%j reaches a catalog, from the older ones on: %p', (text, everywhere) => {
    expect(fitsAddress(text)).toBe(true);
    expect(isNarrow(text)).toBe(everywhere);
    expect(argsOf({ a: text })).toBe(`a:${encodeURIComponent(text)}`);
  });
  test.each(['a.b', 'a!', '＜', '：', 'a/b', '🛒', 'a\u200Bb', 'a\nb', '\u202Ea', '¥100', '50%'])(
    '%j reaches none',
    (text) => {
      expect(fitsAddress(text)).toBe(false);
      expect(argsOf({ a: text })).toBe('');
    },
  );
  test('the order in which they were set makes no other text', () => {
    expect(propsText({ b: 1, a: 2 })).toBe(propsText({ a: 2, b: 1 }) ?? '');
  });
});

describe('a part in a drawing', () => {
  const story = { id: 'parts-button--primary', name: 'Primary' };
  const part = (catalog: string): Shape =>
    partShape({ catalog, name: 'Button', group: 'Parts', story });
  const withThings = (things: readonly Shape[]): Diagram => {
    const fresh = newDiagram();
    const [page] = fresh.pages;
    if (page === undefined) throw new Error('no page');
    return { ...fresh, pages: [{ ...page, things: [...page.things, ...things] }] };
  };
  test('a page begins larger than a part of one', () => {
    const page = partShape({ catalog: ADDRESS, name: 'Shop', group: 'Pages / Shop', story });
    expect([page.box.width, page.box.height]).toEqual([1024, 768]);
    expect(part(ADDRESS).box.width).toBeLessThan(400);
  });
  test('one of the catalog around the editor names no address', () => {
    expect(part('').data?.map(({ name }) => name)).toEqual(['screen']);
    expect(fromCatalog(part(''))).toEqual({ catalog: '', story: story.id, props: {} });
  });
  test('each catalog is named once, and the one around the editor not at all', () => {
    const other = 'https://other.example/';
    const all = [part(ADDRESS), part(other), part(ADDRESS), part('')];
    expect(catalogsIn(withThings(all))).toEqual([ADDRESS, other]);
  });
  test('another story leaves the props, and no props leave no data', () => {
    const set = withProps(part(ADDRESS), { label: 'x' });
    expect(fromCatalog(withStory(set, 'parts-button--danger'))).toMatchObject({
      story: 'parts-button--danger',
      props: { label: 'x' },
    });
    expect(withProps(set, {}).data).toEqual(part(ADDRESS).data ?? []);
  });
});
