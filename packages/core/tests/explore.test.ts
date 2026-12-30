/** Going through a drawing along its lines: what joins what, how far, and the page that shows it. */
import { describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { busiest } from '../src/explore/joins';
import { plain, type Shape } from '../src/model';
import { shape, line, of, NONE, HEAD, CHAIN, fan, thingIn, shapeIn } from './exploreSamples';
import { thingId, thingIds } from './ids';

setupDom();

describe('what is joined', () => {
  test('goes as many lines far as asked, both ways or one', () => {
    const { ids, reach } = of(...CHAIN);
    expect(ids(thingId('b'))).toEqual(['b', 'a', 'c', 'x']);
    expect(ids(thingId('b'), 1, 'out')).toEqual(['b', 'c']);
    expect(ids(thingId('b'), 1, 'in')).toEqual(['b', 'a', 'x']);
    expect(ids(thingId('b'), 2, 'out')).toEqual(['b', 'c', 'd']);
    expect(reach(thingId('b')).goesOn).toBe(true);
    expect(reach(thingId('b'), 2).goesOn).toBe(false);
    expect(reach(thingId('b'), 1, 'in').goesOn).toBe(false);
  });
  test('the arrows say which way a line leads; with none or two it leads both ways', () => {
    const { joins } = of(
      ...['a', 'b', 'c', 'd'].map((id) => shape(thingId(id))),
      line('a', 'b', { start: HEAD, end: NONE }),
      line('a', 'c', { start: NONE, end: NONE }),
      line('a', 'd', { start: HEAD, end: HEAD }),
    );
    expect(joins.beside(thingId('a'), 'out')).toEqual(thingIds('c', 'd'));
    expect(joins.beside(thingId('a'), 'in')).toEqual(thingIds('b', 'c', 'd'));
  });
  test('begins at the shape with the most lines', () => {
    expect(busiest(of(...CHAIN).joins)).toBe(thingId('b'));
    expect(busiest(of(shape(thingId('a'))).joins)).toBeUndefined();
  });
  test('a row of a class or a table is the whole of it', () => {
    const { joins } = of(
      shape(thingId('class'), { shape: 'swimlane', container: true }),
      shape(thingId('field'), { shape: 'text', parent: thingId('class') }),
      shape(thingId('table'), { shape: 'table', container: true }),
      shape(thingId('row'), { shape: 'tableRow', parent: thingId('table') }),
      shape(thingId('cell'), { shape: 'partialRectangle', parent: thingId('row') }),
      line('field', 'row'),
      line('cell', 'field', { id: thingId('back') }),
    );
    expect(joins.beside(thingId('class'), 'both')).toEqual(thingIds('table'));
    expect(joins.whole(thingId('cell'))).toBe(thingId('table'));
  });
  test('a group is one shape, unless lines join what is in it', () => {
    const group = (id: string): Shape => shape(thingId(id), { shape: 'group' });
    const { joins } = of(
      group('icon'),
      shape(thingId('picture'), { parent: thingId('icon') }),
      group('part'),
      shape(thingId('one'), { parent: thingId('part') }),
      shape(thingId('two'), { parent: thingId('part') }),
      line('picture', 'one'),
      line('one', 'two'),
    );
    expect(joins.beside(thingId('one'), 'both')).toEqual(thingIds('icon', 'two'));
  });
  test('what is hidden is not there, and what is folded is the container', () => {
    const { joins } = of(
      shape(thingId('a')),
      shape(thingId('box'), { shape: 'swimlane', container: true, collapsed: true }),
      shape(thingId('inner'), { parent: thingId('box') }),
      shape(thingId('gone'), { hidden: true }),
      line('a', 'inner'),
      line('a', 'gone'),
    );
    expect(joins.beside(thingId('a'), 'both')).toEqual(thingIds('box'));
  });
});

describe('the page that shows it', () => {
  test('puts what leads there on the left, and where it leads on the right', () => {
    const page = of(...CHAIN).shown(thingId('b'));
    const x = (id: string): number => shapeIn(page, id).box.x;
    expect(x('a')).toBeLessThan(x('b'));
    expect(x('x')).toBeLessThan(x('b'));
    expect(x('b')).toBeLessThan(x('c'));
    expect(page.things.filter(({ kind }) => kind === 'line').map(({ id }) => id)).toEqual(
      thingIds('a-b', 'b-c', 'x-b'),
    );
  });
  test('a sign stands for those that are too many, until they are asked for', () => {
    const { shown, reach } = of(...fan(20));
    const page = shown(thingId('hub'));
    expect(plain(shapeIn(page, 'more hub').text)).toBe('+8');
    expect(page.things.filter(({ kind }) => kind === 'shape')).toHaveLength(14);
    expect(
      shown(thingId('hub'), 1, 'both', ['hub']).things.some(({ id }) => id === 'more hub'),
    ).toBe(false);
    // A sign for a single one would save nothing
    expect(of(...fan(13)).reach(thingId('hub')).left.size).toBe(0);
    expect(reach(thingId('n0'), 2).left).toEqual(new Map([[thingId('hub'), 7]]));
  });
  test('brings along what lies in a shape, and folds what holds others that are joined', () => {
    const page = of(
      shape(thingId('pool'), {
        shape: 'swimlane',
        container: true,
        box: { x: 500, y: 0, width: 400, height: 300 },
      }),
      shape(thingId('task'), {
        parent: thingId('pool'),
        box: { x: 20, y: 60, width: 100, height: 40 },
      }),
      shape(thingId('class'), { shape: 'swimlane', container: true, locked: true }),
      shape(thingId('field'), { shape: 'text', parent: thingId('class') }),
      shape(thingId('other')),
      line('field', 'pool'),
      line('task', 'other'),
      shape(thingId('label'), {
        shape: 'text',
        parent: thingId('field-pool'),
        placed: { x: 0, y: 0 },
      }),
    ).shown(thingId('class'));
    expect(shapeIn(page, 'pool')).toMatchObject({
      collapsed: true,
      box: { width: 400, height: 23 },
    });
    expect(page.things.some(({ id }) => id === 'task')).toBe(false);
    expect(shapeIn(page, 'class').locked).toBe(false);
    expect(shapeIn(page, 'field').parent).toBe(thingId('class'));
    expect(thingIn(page, 'field-pool')).toMatchObject({
      from: { thing: 'field' },
      to: { thing: 'pool' },
    });
    expect(shapeIn(page, 'label').parent).toBe(thingId('field-pool'));
  });
  test('fills in the data of what a shape lay in', () => {
    const page = of(
      shape(thingId('area'), { container: true, data: [{ name: 'owner', value: 'Mika' }] }),
      shape(thingId('a'), {
        parent: thingId('area'),
        placeholders: true,
        data: [{ name: 'state', value: 'up' }],
      }),
      shape(thingId('b')),
      line('a', 'b'),
    ).shown(thingId('b'));
    expect(shapeIn(page, 'a').data).toEqual([
      { name: 'owner', value: 'Mika' },
      { name: 'state', value: 'up' },
    ]);
  });
});
