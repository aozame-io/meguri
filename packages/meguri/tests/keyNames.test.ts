/** The shortcuts beside the items of the menus. */
import { expect, test } from 'bun:test';

import { written } from '../src/keyNames';

test('a Mac has signs for them, in its own order', () => {
  expect(written('Ctrl+Shift+F', true)).toBe('⇧⌘F');
  expect(written('Ctrl+Alt+K', true)).toBe('⌥⌘K');
  expect(written('Alt+Enter', true)).toBe('⌥↩');
  expect(written('Delete', true)).toBe('⌫');
});
test('elsewhere they are written out', () => {
  expect(written('Ctrl+Shift+F', false)).toBe('Ctrl+Shift+F');
  expect(written('F2', false)).toBe('F2');
});
