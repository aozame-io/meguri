/** The colors and fonts that the panel offers. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { fontsFor } from '../src/fonts';
import { letterSwatchesOf, swatchesOf } from '../src/swatches';
import { wordsOf } from '../src/words';
import { clear, open, press, thing } from './editorStage';

setupDom();
afterEach(clear);

test('they are named in the words of the page', () => {
  const words = wordsOf('en', undefined);
  expect(swatchesOf(words)).toHaveLength(16);
  expect(swatchesOf(wordsOf('ja', undefined))[0]?.title).toBe('白');
  expect(letterSwatchesOf(words)[0]).toEqual({ value: '#000000', title: 'Black' });
  expect(fontsFor(words, newDiagram()).map(([family]) => family)).toContain('Georgia');
});
test('the font of the drawing stands among them too', async () => {
  const styled = await readDrawio(
    fileOf(cells(PAIR.replace('style="', 'style="fontFamily=Papyrus;'))),
  );
  await open({ diagram: styled });
  await press(thing('a'), 60, 50);
  const fonts = Array.from(
    one('section[aria-label="Text"]').querySelectorAll('option'),
    ({ value }) => value,
  );
  expect(fonts).toContain('Papyrus');
  expect(fonts).toContain('Georgia');
});
