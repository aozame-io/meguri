/** The list of what is on a page, and moving things in it. */
import { expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { withLayer } from '../src/editor/layers';
import { contentsOf, movedInList, type Entry, type Spot } from '../src/editor/outline';
import type { Page } from '../src/model';
import { thingId } from './ids';
import { drawing, frame, made } from './stackSamples';

const pageWith = (...things: Parameters<typeof drawing>[0]): Page => {
  const [page] = drawing(things).pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const free = (id: string, x = 0) =>
  made(thingId(id), [40, 20], {
    parent: thingId('layer'),
    box: { x, y: 0, width: 40, height: 20 },
  });
const shown = (entries: readonly Entry[]): string =>
  entries.map(({ id, parts }) => (parts === undefined ? id : `${id}(${shown(parts)})`)).join(' ');
const listed = (page: Page): string => shown(contentsOf(page));
const moved = (page: Page, id: string, spot: Spot): string =>
  listed(movedInList(page, thingId(id), spot));
const box = () => frame({ stack: undefined, box: { x: 100, y: 50, width: 300, height: 200 } });

test('the front comes first, but a stack goes as it is read', () => {
  const things = [
    free('a'),
    made(thingId('one'), [40, 20]),
    made(thingId('two'), [40, 20]),
    free('b'),
  ];
  expect(listed(pageWith(frame(), ...things))).toBe('b a frame(one two)');
  expect(listed(pageWith(box(), ...things))).toBe('b a frame(two one)');
});
test('layers are listed where there is more than one', () => {
  const { page, id } = withLayer(pageWith(free('a')), 'Notes');
  expect(listed(page)).toBe(`${id}() layer(a)`);
  expect(moved(page, 'a', { id, where: 'inside' })).toBe(`${id}(a) layer()`);
  expect(movedInList(page, thingId('layer'), { id, where: 'before' })).toBe(page);
});
test('before, after and into another one, at the same place of the sheet', () => {
  const page = pageWith(free('a'), free('b', 500), box(), made(thingId('in'), [40, 20]));
  expect(listed(page)).toBe('frame(in) b a');
  expect(moved(page, 'a', { id: thingId('frame'), where: 'before' })).toBe('a frame(in) b');
  expect(moved(page, 'a', { id: thingId('b'), where: 'before' })).toBe('frame(in) a b');
  expect(movedInList(page, thingId('a'), { id: thingId('b'), where: 'after' })).toBe(page);
  expect(moved(page, 'b', { id: thingId('in'), where: 'after' })).toBe('frame(in b) a');
  expect(moved(page, 'b', { id: thingId('frame'), where: 'inside' })).toBe('frame(b in) a');
  expect(moved(page, 'in', { id: thingId('a'), where: 'after' })).toBe('frame() b a in');
  const placeOf = (one: Page, id: string) =>
    sceneOf(one, { measure: guessed, live: false }).placed.get(thingId(id))?.box;
  const next = movedInList(page, thingId('b'), { id: thingId('in'), where: 'after' });
  expect(placeOf(next, 'b')).toEqual({ x: 500, y: 0, width: 40, height: 20 });
});
test('what cannot be there stays where it is', () => {
  const page = pageWith(box(), made(thingId('in'), [40, 20]), free('a'));
  (
    [
      ['frame', { id: thingId('in'), where: 'after' }],
      ['frame', { id: thingId('frame'), where: 'inside' }],
      ['frame', { id: thingId('a'), where: 'inside' }],
      ['gone', { id: thingId('a'), where: 'after' }],
      ['a', { id: thingId('gone'), where: 'after' }],
    ] satisfies [string, Spot][]
  ).forEach(([id, spot]) => {
    expect(movedInList(page, thingId(id), spot)).toBe(page);
  });
});
