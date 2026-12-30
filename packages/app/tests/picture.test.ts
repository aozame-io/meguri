/** The small picture of a drawing in the list. */
import { expect, test } from 'bun:test';

import { readDrawio } from 'meguri/preact';

import { pictureOf } from '../src/picture';
import { drawing } from './fakes';

const many = (count: number): string =>
  drawing('One').replace(
    '</root>',
    `${Array.from({ length: count }, (_, i) => `<mxCell id="s${String(i)}" vertex="1" parent="1"><mxGeometry width="9" height="9" as="geometry"/></mxCell>`).join('')}</root>`,
  );

test('a drawing with very many things has no small picture', async () => {
  expect(pictureOf(await readDrawio(many(10)))).toStartWith('<svg');
  expect(pictureOf(await readDrawio(many(3000)))).toBeUndefined();
});
