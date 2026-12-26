/** What the app keeps from one start to the next. */
import { beforeEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { CATALOGS as KEY, keep, kept } from '../src/kept';

setupDom();
beforeEach(() => {
  localStorage.clear();
});

test('what was open is open again, and what was closed is not', () => {
  expect(kept(KEY)).toBeUndefined();
  keep(KEY, ['https://a.example/', 'https://b.example/']);
  expect(kept(KEY)).toEqual(['https://a.example/', 'https://b.example/']);
  keep(KEY, []);
  expect(kept(KEY)).toEqual([]);
});
test.each([['{'], ['null'], ['{"a":1}'], ['"https://a.example/"']])(
  '%p, which is no list, is as if nothing was kept',
  (text) => {
    localStorage.setItem(KEY, text);
    expect(kept(KEY)).toBeUndefined();
  },
);
test('only the texts in a list are taken', () => {
  localStorage.setItem(KEY, '["https://a.example/",1,null,["x"]]');
  expect(kept(KEY)).toEqual(['https://a.example/']);
});
test('the app starts where nothing can be kept', () => {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('not here', 'SecurityError');
    },
  });
  try {
    expect(() => {
      keep(KEY, ['https://a.example/']);
    }).not.toThrow();
    expect(kept(KEY)).toBeUndefined();
  } finally {
    if (own === undefined) Reflect.deleteProperty(globalThis, 'localStorage');
    else Object.defineProperty(globalThis, 'localStorage', own);
  }
});
