/** Where the buttons for the letters stand while a text is typed. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { putBeside } from '../src/editor/typingPlace';

setupDom();
afterEach(() => document.body.replaceChildren());

const boxed = (box: [x: number, y: number, width: number, height: number]): HTMLElement => {
  const element = document.createElement('div');
  document.body.append(element);
  element.getBoundingClientRect = () => new DOMRect(...box);
  Object.defineProperties(element, {
    offsetWidth: { value: box[2] },
    offsetHeight: { value: box[3] },
  });
  return element;
};
/** The top of the buttons, 40 high, beside a field that is 20 high in a drawing from 100 down to 700. */
const topBeside = (field: number, shapeTop: number | undefined): number => {
  const host = boxed([0, 100, 800, 600]);
  const bar = boxed([0, 0, 300, 40]);
  Object.defineProperty(bar, 'offsetParent', { value: host });
  putBeside(bar, boxed([200, field, 120, 20]), host, shapeTop);
  return Number.parseFloat(bar.style.top);
};

test('they leave the shape in sight', () => {
  // The shape begins 20 above its field, at 300 in the drawing
  expect(topBeside(420, 300)).toBe(300 - 48);
  // A line has no box of its own
  expect(topBeside(420, undefined)).toBe(320 - 48);
});
test('in a high shape, and where there is no room over it, they stay at the text', () => {
  expect(topBeside(600, 100)).toBe(500 - 48);
  expect(topBeside(180, 30)).toBe(80 - 48);
});
