import { expect, test } from 'bun:test';

import { DiagramError } from 'meguri/preact';

import { failureOf } from '../src/failure';
import { toldWords } from '../src/toldWords';

test('the notice of a workbook says what is not in it', () => {
  const what = new Set(['merged', 'pictures'] as const);
  expect(toldWords.en.unread(what)).toContain('merged cells, pictures and charts');
  expect(toldWords.ja.unread(what)).toContain('セルの結合、画像とグラフ');
  expect(toldWords.zh.unread(what)).toContain('合并的单元格、图片和图表');
});

test('an old file, or one with a password, is not said to be damaged', () => {
  expect(failureOf(new DiagramError('old', { isTooOld: true }))).toBe('tooOld');
  expect(failureOf(new DiagramError('damaged'))).toBe('notOpened');
});
