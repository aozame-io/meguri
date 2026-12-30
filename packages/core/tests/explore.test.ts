/** Going through a drawing along its lines: what joins what, how far, and the page that shows it. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { PageId, sure } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { createExplorer, hasJoins, type Explorer } from '../src/explore/explorer';
import { busiest, joinsOf, type Way } from '../src/explore/joins';
import { nearbyPage, reachedFrom } from '../src/explore/nearby';
import { newLine, newShape } from '../src/file/fresh';
import {
  endAt,
  newLayer,
  plain,
  richOf,
  type Line,
  type Page,
  type Shape,
  type Thing,
} from '../src/model';

setupDom();

const layer = newLayer('layer1');
const shape = (id: string, more: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', layer.id, { x: 0, y: 0, width: 100, height: 40 }),
  id,
  text: richOf(id),
  ...more,
});
const line = (from: string, to: string, more: Partial<Line> = {}): Line => ({
  ...newLine(layer.id, endAt(from), endAt(to), 'straight'),
  id: `${from}-${to}`,
  ...more,
});
const pageOf = (...things: Thing[]): Page => ({
  id: sure(PageId, 'p'),
  name: 'Page',
  things: [layer, ...things],
  grid: true,
  gridSize: 10,
  background: undefined,
  kept: undefined,
});
const of = (...things: Thing[]) => {
  const scene = sceneOf(pageOf(...things), { measure: guessed, live: false });
  const joins = joinsOf(scene);
  const reach = (start: string, levels = 1, way: Way = 'both', opened: readonly string[] = []) =>
    reachedFrom(joins, { start, levels, way, opened: new Set(opened) });
  const ids = (...given: Parameters<typeof reach>): string[] => [...reach(...given).ids];
  const shown = (...given: Parameters<typeof reach>): Page =>
    nearbyPage(scene, joins, reach(...given), (count) => `+${String(count)}`);
  return { joins, reach, ids, shown };
};
const NONE = { head: 'none', size: 6, filled: true };
const HEAD = { head: 'classic', size: 6, filled: true };

/** a → b → c → d, and x → b. */
const CHAIN: readonly Thing[] = [
  ...['a', 'b', 'c', 'd', 'x'].map((id) => shape(id)),
  line('a', 'b'),
  line('b', 'c'),
  line('c', 'd'),
  line('x', 'b'),
];
const fan = (count: number): Thing[] => [
  shape('hub'),
  ...Array.from({ length: count }, (_, i) => [
    shape(`n${String(i)}`),
    line('hub', `n${String(i)}`),
  ]).flat(),
];
const thingIn = (page: Page, id: string): Thing => {
  const found = page.things.find((thing) => thing.id === id);
  if (found === undefined) throw new Error(`no ${id}`);
  return found;
};
const shapeIn = (page: Page, id: string): Shape => {
  const found = thingIn(page, id);
  if (found.kind !== 'shape') throw new Error(`${id} is no shape`);
  return found;
};

describe('what is joined', () => {
  test('goes as many lines far as asked, both ways or one', () => {
    const { ids, reach } = of(...CHAIN);
    expect(ids('b')).toEqual(['b', 'a', 'c', 'x']);
    expect(ids('b', 1, 'out')).toEqual(['b', 'c']);
    expect(ids('b', 1, 'in')).toEqual(['b', 'a', 'x']);
    expect(ids('b', 2, 'out')).toEqual(['b', 'c', 'd']);
    expect(reach('b').goesOn).toBe(true);
    expect(reach('b', 2).goesOn).toBe(false);
    expect(reach('b', 1, 'in').goesOn).toBe(false);
  });
  test('the arrows say which way a line leads; with none or two it leads both ways', () => {
    const { joins } = of(
      ...['a', 'b', 'c', 'd'].map((id) => shape(id)),
      line('a', 'b', { start: HEAD, end: NONE }),
      line('a', 'c', { start: NONE, end: NONE }),
      line('a', 'd', { start: HEAD, end: HEAD }),
    );
    expect(joins.beside('a', 'out')).toEqual(['c', 'd']);
    expect(joins.beside('a', 'in')).toEqual(['b', 'c', 'd']);
  });
  test('begins at the shape with the most lines', () => {
    expect(busiest(of(...CHAIN).joins)).toBe('b');
    expect(busiest(of(shape('a')).joins)).toBeUndefined();
  });
  test('a row of a class or a table is the whole of it', () => {
    const { joins } = of(
      shape('class', { shape: 'swimlane', container: true }),
      shape('field', { shape: 'text', parent: 'class' }),
      shape('table', { shape: 'table', container: true }),
      shape('row', { shape: 'tableRow', parent: 'table' }),
      shape('cell', { shape: 'partialRectangle', parent: 'row' }),
      line('field', 'row'),
      line('cell', 'field', { id: 'back' }),
    );
    expect(joins.beside('class', 'both')).toEqual(['table']);
    expect(joins.whole('cell')).toBe('table');
  });
  test('a group is one shape, unless lines join what is in it', () => {
    const group = (id: string): Shape => shape(id, { shape: 'group' });
    const { joins } = of(
      group('icon'),
      shape('picture', { parent: 'icon' }),
      group('part'),
      shape('one', { parent: 'part' }),
      shape('two', { parent: 'part' }),
      line('picture', 'one'),
      line('one', 'two'),
    );
    expect(joins.beside('one', 'both')).toEqual(['icon', 'two']);
  });
  test('what is hidden is not there, and what is folded is the container', () => {
    const { joins } = of(
      shape('a'),
      shape('box', { shape: 'swimlane', container: true, collapsed: true }),
      shape('inner', { parent: 'box' }),
      shape('gone', { hidden: true }),
      line('a', 'inner'),
      line('a', 'gone'),
    );
    expect(joins.beside('a', 'both')).toEqual(['box']);
  });
});

describe('the page that shows it', () => {
  test('puts what leads there on the left, and where it leads on the right', () => {
    const page = of(...CHAIN).shown('b');
    const x = (id: string): number => shapeIn(page, id).box.x;
    expect(x('a')).toBeLessThan(x('b'));
    expect(x('x')).toBeLessThan(x('b'));
    expect(x('b')).toBeLessThan(x('c'));
    expect(page.things.filter(({ kind }) => kind === 'line').map(({ id }) => id)).toEqual([
      'a-b',
      'b-c',
      'x-b',
    ]);
  });
  test('a sign stands for those that are too many, until they are asked for', () => {
    const { shown, reach } = of(...fan(20));
    const page = shown('hub');
    expect(plain(shapeIn(page, 'more hub').text)).toBe('+8');
    expect(page.things.filter(({ kind }) => kind === 'shape')).toHaveLength(14);
    expect(shown('hub', 1, 'both', ['hub']).things.some(({ id }) => id === 'more hub')).toBe(false);
    // A sign for a single one would save nothing
    expect(of(...fan(13)).reach('hub').left.size).toBe(0);
    expect(reach('n0', 2).left).toEqual(new Map([['hub', 7]]));
  });
  test('brings along what lies in a shape, and folds what holds others that are joined', () => {
    const page = of(
      shape('pool', {
        shape: 'swimlane',
        container: true,
        box: { x: 500, y: 0, width: 400, height: 300 },
      }),
      shape('task', { parent: 'pool', box: { x: 20, y: 60, width: 100, height: 40 } }),
      shape('class', { shape: 'swimlane', container: true, locked: true }),
      shape('field', { shape: 'text', parent: 'class' }),
      shape('other'),
      line('field', 'pool'),
      line('task', 'other'),
      shape('label', { shape: 'text', parent: 'field-pool', placed: { x: 0, y: 0 } }),
    ).shown('class');
    expect(shapeIn(page, 'pool')).toMatchObject({
      collapsed: true,
      box: { width: 400, height: 23 },
    });
    expect(page.things.some(({ id }) => id === 'task')).toBe(false);
    expect(shapeIn(page, 'class').locked).toBe(false);
    expect(shapeIn(page, 'field').parent).toBe('class');
    expect(thingIn(page, 'field-pool')).toMatchObject({
      from: { thing: 'field' },
      to: { thing: 'pool' },
    });
    expect(shapeIn(page, 'label').parent).toBe('field-pool');
  });
  test('fills in the data of what a shape lay in', () => {
    const page = of(
      shape('area', { container: true, data: [{ name: 'owner', value: 'Mika' }] }),
      shape('a', { parent: 'area', placeholders: true, data: [{ name: 'state', value: 'up' }] }),
      shape('b'),
      line('a', 'b'),
    ).shown('b');
    expect(shapeIn(page, 'a').data).toEqual([
      { name: 'owner', value: 'Mika' },
      { name: 'state', value: 'up' },
    ]);
  });
});

describe('on the screen', () => {
  let explorer: Explorer | undefined;
  afterEach(() => {
    explorer?.destroy();
    explorer = undefined;
    document.body.replaceChildren();
  });
  const opened = (page: Page, start?: string, onChange?: () => void): Explorer => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    const host = document.createElement('div');
    document.body.append(host);
    explorer = createExplorer(host, {
      page,
      start,
      ...(onChange === undefined ? {} : { onChange }),
    });
    return explorer;
  };
  const key = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    document.querySelector('.meguri-canvas')?.dispatchEvent(event);
    return event;
  };
  const ids = ({ stage }: Explorer): string[] =>
    stage.editor.page().things.flatMap(({ id, kind }) => (kind === 'shape' ? [id] : []));

  test('goes from one shape to the next, and back', () => {
    const made = opened(pageOf(...CHAIN), 'a');
    expect(made.now()).toEqual({ id: 'a', name: 'a' });
    expect(made.counts()).toEqual({ in: 0, out: 1 });
    expect(made.canGoBack()).toBe(false);
    made.go('b');
    expect(ids(made)).toEqual(['b', 'a', 'c', 'x']);
    expect(made.stage.editor.selection()).toEqual(['b']);
    made.go('b');
    made.back();
    expect(made.now()?.id).toBe('a');
    made.back();
    expect(ids(made)).toEqual(['a', 'b']);
  });
  test('shows more and less, and only one way', () => {
    const made = opened(pageOf(...CHAIN), 'a');
    made.setLevels(2);
    expect(ids(made)).toEqual(['a', 'b', 'c', 'x']);
    expect(made.canGrow()).toBe(true);
    made.setWay('out');
    expect(ids(made)).toEqual(['a', 'b', 'c']);
    made.setLevels(0);
    expect(made.levels()).toBe(1);
    expect(made.way()).toBe('out');
  });
  test('Enter goes on to the chosen shape and opens the sign, and Escape is left to the window', async () => {
    let told = 0;
    const made = opened(pageOf(...fan(20)), 'n0', () => {
      told += 1;
    });
    await flush();
    made.stage.editor.select(['hub']);
    expect(key('Enter').defaultPrevented).toBe(true);
    expect(made.now()?.id).toBe('hub');
    made.stage.editor.select(['more hub']);
    key('Enter');
    expect(ids(made)).toHaveLength(21);
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(made.stage.editor.selection()).toEqual(['hub']);
    expect(told).toBeGreaterThan(1);
  });
  test('begins at the shape a chosen line comes from, or else at the busiest', () => {
    expect(opened(pageOf(...CHAIN), 'c-d').now()?.id).toBe('c');
    expect(opened(pageOf(...CHAIN, shape('alone')), 'alone').now()?.id).toBe('b');
  });
  test('a page without lines has nothing to go through', () => {
    const page = pageOf(shape('a'));
    expect(hasJoins(page)).toBe(false);
    expect(hasJoins(pageOf(...CHAIN))).toBe(true);
    const made = opened(page);
    expect(made.now()).toBeUndefined();
    expect(ids(made)).toEqual([]);
  });
});
