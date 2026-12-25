/** The small page inside of the drawing: every change of it becomes a word to the window. */
import { expect, test } from 'bun:test';

import { Page } from '../src/page/page';

test('a change is said once, and only when it is one', () => {
  let asked = 0;
  const page = new Page(() => {
    asked += 1;
  });
  const [group, rect] = [page.createElement('g'), page.createElement('rect')];
  rect.setAttribute('x', '1');
  rect.setAttribute('x', '1');
  group.append(rect);
  expect(page.words()).toEqual([
    ['make', 1, 'g'],
    ['make', 2, 'rect'],
    ['set', 2, 'x', '1'],
    ['put', 2, 1, 0],
  ]);
  expect(asked).toBe(1);
  expect(page.words()).toEqual([]);
  rect.removeAttribute('x');
  expect(asked).toBe(2);
  expect(page.words()).toEqual([['set', 2, 'x', null]]);
});

test('elements keep their order, and those that are gone have no number', () => {
  const page = new Page(() => undefined);
  const group = page.createElement('g');
  const [a, b, c] = [page.createElement('a'), page.createElement('b'), page.createElement('c')];
  group.append(a, b);
  a.before(c);
  expect(group.childNodes).toEqual([c, a, b]);
  // What is put elsewhere is no longer where it was
  c.before(b);
  expect(group.childNodes).toEqual([b, c, a]);
  expect(page.numbered(c.number)).toBe(c);
  page.words();
  c.remove();
  expect(group.childNodes).toEqual([b, a]);
  expect(page.words()).toEqual([['drop', c.number]]);
  expect(page.numbered(c.number)).toBeUndefined();
});

test('data and classes are found as in a browser', () => {
  const page = new Page(() => undefined);
  const group = page.createElement('g');
  const inner = page.createElement('path');
  group.append(inner);
  group.dataset['thingId'] = 'a';
  group.classList.add('one');
  expect(group.dataset['thingId']).toBe('a');
  expect(inner.closest('[data-thing-id]')).toBe(group);
  expect(inner.closest('.two, .one')).toBe(group);
  expect(inner.closest('.two')).toBeNull();
});
