/** How a drawing lies on paper. */
import { describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { diagramFromText } from '../../core/src/written/fromText';
import { printed } from '../src/printing';
import { lay, type PaperLook } from '../src/sheets';

setupDom();
const LOOK: PaperLook = {
  paper: 'A4',
  turned: 'auto',
  fit: 'one',
  across: 2,
  percent: 100,
  margin: 10,
};

describe('on one sheet', () => {
  test('a large drawing gets smaller, and the paper is turned as it is', () => {
    const laid = lay([4000, 1000], LOOK);
    expect(laid).toMatchObject({ width: 297, height: 210, columns: 1, rows: 1, left: 0 });
    expect(laid.scale * 4000).toBeCloseTo(laid.wide);
    expect(lay([1000, 4000], LOOK)).toMatchObject({ width: 210, height: 297, columns: 1, rows: 1 });
  });
  test('a small one keeps its size, in the middle', () => {
    const laid = lay([100, 200], LOOK);
    expect(laid.scale).toBe(1);
    expect(laid.left).toBeCloseTo((laid.wide - 100) / 2);
    expect(laid.top).toBeCloseTo((laid.high - 200) / 2);
  });
});

test('as wide as so many sheets, and as high as that makes it', () => {
  const laid = lay([1000, 1000], { ...LOOK, turned: 'portrait', fit: 'across', across: 3 });
  expect(laid).toMatchObject({ columns: 3, rows: 3 });
  expect(laid.scale * 1000).toBeCloseTo(3 * laid.wide);
});
test('in percent on as many sheets as that takes', () => {
  const look: PaperLook = { ...LOOK, turned: 'landscape', fit: 'percent', percent: 200 };
  expect(lay([700, 300], look)).toMatchObject({ columns: 2, rows: 1, scale: 2 });
});

test('each sheet has its part of the page, and one page can be printed alone', () => {
  const one = diagramFromText('flowchart LR\n  a[One] --> b[Two]');
  const two = { ...one, pages: [...one.pages, ...one.pages] };
  const sheets = (text: string): number => text.split('<div class="sheet').length - 1;
  const paper: PaperLook = { ...LOOK, fit: 'across' };
  expect(printed(two, 'plan', undefined, { paper })).toContain('size:297mm 210mm');
  expect(sheets(printed(two, 'plan', undefined, { paper }))).toBe(4);
  expect(sheets(printed(two, 'plan', undefined, { paper, page: 1 }))).toBe(2);
  expect(sheets(printed(two, 'plan', undefined, { page: 1 }))).toBe(1);
});
