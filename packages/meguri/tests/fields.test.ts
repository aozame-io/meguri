/** The rows of the panels, by themselves. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { clear, draw, one } from '../../../tests/stage';
import { NumberRow } from '../src/fields';

setupDom();
afterEach(clear);

test('a number typed as soon as the field is there is not written over', async () => {
  const given: number[] = [];
  draw(NumberRow, {
    label: 'Length',
    value: 16,
    onChange: (value) => {
      given.push(value);
    },
  });
  const field = one('input');
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  field.focus();
  field.value = '2';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  // Effects that wait for the picture come after the usual wait
  await flush(60);
  expect(field.value).toBe('2');
  expect(given).toEqual([2]);
});
