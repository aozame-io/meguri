/** The columns of a frame in the editor: the panel, the drawing, and shapes that are pulled to them. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, drag, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const page = () =>
  drawing([
    made(thingId('frame'), [400, 200], { parent: thingId('layer'), container: true }),
    made(thingId('card'), [60, 40], {
      parent: thingId('frame'),
      box: { x: 16, y: 20, width: 60, height: 40 },
    }),
  ]);
const bars = (): number => all('[data-part="columns"] > rect').length;

test('a frame gets columns, and what is pulled in it stops at their edges', async () => {
  const editor = await open({ defaultDiagram: page() });
  await press(thing('frame'), 300, 150);
  one('[aria-label="Layout guides"] input[type="checkbox"]').click();
  await flush();
  expect(bars()).toBe(4);
  // 4 columns of 80, 16 apart, 16 from the sides: the second ends at 192
  expect(shape(editor.now(), 'frame').columns).toEqual({ count: 4, gap: 16, margin: 16 });
  await press(thing('card'), 30, 30);
  await drag(one('[data-handle="e"]'), [
    [76, 40],
    [120, 40],
    [189, 40],
  ]);
  expect(shape(editor.now(), 'card').box).toEqual({ x: 16, y: 20, width: 176, height: 40 });
  expect(all('[data-part="guide"]')).toHaveLength(0);
});

test('a reader does not see the columns', async () => {
  const [first] = page().pages;
  if (first === undefined) throw new Error('no page');
  const things = first.things.map((item) =>
    item.kind === 'shape' && item.container
      ? { ...item, columns: { count: 3, gap: 0, margin: 0 } }
      : item,
  );
  await open({ defaultDiagram: { ...page(), pages: [{ ...first, things }] }, readOnly: true });
  expect(bars()).toBe(0);
});
