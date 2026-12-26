/** The addresses of catalogs from one start of the app to the next. */
import { beforeEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { keepCatalogs, keptCatalogs } from '../src/catalogs';

setupDom();
const KEY = 'meguri.catalogs';
beforeEach(() => {
  localStorage.clear();
});

test('what was open is open again, and what was closed is not', () => {
  expect(keptCatalogs()).toEqual([]);
  keepCatalogs(['https://a.example/', 'https://b.example/']);
  expect(keptCatalogs()).toEqual(['https://a.example/', 'https://b.example/']);
  keepCatalogs([]);
  expect(keptCatalogs()).toEqual([]);
});
test.each([['{'], ['null'], ['{"a":1}'], ['"https://a.example/"']])(
  '%p, which is no list, opens nothing',
  (text) => {
    localStorage.setItem(KEY, text);
    expect(keptCatalogs()).toEqual([]);
  },
);
test('only the texts in a list are taken', () => {
  localStorage.setItem(KEY, '["https://a.example/",1,null,["x"]]');
  expect(keptCatalogs()).toEqual(['https://a.example/']);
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
      keepCatalogs(['https://a.example/']);
    }).not.toThrow();
    expect(keptCatalogs()).toEqual([]);
  } finally {
    if (own === undefined) Reflect.deleteProperty(globalThis, 'localStorage');
    else Object.defineProperty(globalThis, 'localStorage', own);
  }
});
