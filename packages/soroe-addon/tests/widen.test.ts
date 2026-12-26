/** A map on a docs page is as wide as what is free around the column. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { widen } from '../src/widen';

setupDom();
afterEach(() => {
  document.body.replaceChildren();
});

const at = (element: Element, left: number, right: number): void => {
  element.getBoundingClientRect = () => new DOMRect(left, 0, right - left, 100);
};
/** The margins on a window of 1400, with the column from 92 to 1116 and 32 of space in it. */
function marginsWith(contents?: [number, number]): string[] {
  document.body.innerHTML =
    '<div id="docs-root"><div><article><div><p></p></div></article><aside></aside></div></div>';
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: 1400,
  });
  const [column, around, flow, aside] = ['article', 'article > div', 'p', 'aside'].map((name) =>
    document.querySelector<HTMLElement>(name),
  );
  if (!column || !around || !flow || !aside) throw new Error('no page');
  at(column, 92, 1116);
  at(around, 124, 1084);
  at(aside, ...(contents ?? [0, 0]));
  widen(flow)();
  return [flow.style.marginLeft, flow.style.marginRight];
}

test('from edge to edge of the window', () => {
  expect(marginsWith()).toEqual(['-108px', '-300px']);
});
test('the table of contents beside it is left free, on either side', () => {
  expect(marginsWith([1132, 1308])).toEqual(['-108px', '-32px']);
  expect(marginsWith([0, 92])).toEqual(['-16px', '-300px']);
});
