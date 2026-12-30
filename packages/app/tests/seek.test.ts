/** Finding a drawing in the list. */
import { expect, test } from 'bun:test';

import { drawSvg, readDiagram } from 'meguri/preact';

import { firstIn, isFound, writtenIn } from '../src/seek';
import { drawing } from './fakes';

const pictureWith = async (text: string): Promise<string> =>
  drawSvg(await readDiagram(drawing(text).replace('vertex=', 'style="whiteSpace=wrap;" vertex=')));

test('by a part of the name, in any case and width', () => {
  expect(isFound('plan', 'Trip PLAN.megu', undefined)).toBeTrue();
  expect(isFound('ｐｌａｎ', 'Trip plan', undefined)).toBeTrue();
  expect(isFound('plan trip', 'Trip plan', undefined)).toBeTrue();
  expect(isFound('plan home', 'Trip plan', undefined)).toBeFalse();
  expect(isFound(' ', 'Trip plan', undefined)).toBeTrue();
});

test('by what is written in it, also over the end of a line', async () => {
  const picture = await pictureWith('在庫があるかどうかを倉庫の担当者に確かめてから返事をする');
  expect(picture.match(/<text/gu)?.length).toBeGreaterThan(1);
  expect(
    isFound('在庫があるかどうかを倉庫の担当者に確かめてから返事をする', '', picture),
  ).toBeTrue();
  expect(isFound('発送', '', picture)).toBeFalse();
});

test('one without a name is told by the first that is written in it, when that is short', async () => {
  expect(firstIn(await pictureWith('Order'))).toBe('Order');
  const long = firstIn(await pictureWith('あ'.repeat(60))) ?? '';
  expect(long).toEndWith('…');
  expect(long.length).toBeLessThan(30);
  expect(firstIn(undefined)).toBeUndefined();
  expect(firstIn('<svg></svg>')).toBeUndefined();
});

test('by signs that a picture has in another form, and not by how it is drawn', async () => {
  const picture = await pictureWith('a &lt; b');
  expect(writtenIn(picture).trim()).toBe('a<b');
  expect(isFound('stroke', '', picture)).toBeFalse();
});
