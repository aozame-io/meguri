/** The part of the panel that says how the next screen comes, and the button to try pages of one's own frames. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newLine } from '../../core/src/file/fresh';
import { endAt, type Line } from '../../core/src/model';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, thing, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const page = (container: boolean) =>
  drawing([
    made('first', [100, 100], { parent: 'layer', container }),
    made('last', [100, 100], {
      parent: 'layer',
      container,
      box: { x: 300, y: 0, width: 100, height: 100 },
    }),
    { ...newLine('layer', endAt('first'), endAt('last'), 'straight'), id: 'way' },
  ]);
const wayIn = ({ now }: Opened): Line => {
  const line = thingsOf(now()).find(({ id }) => id === 'way');
  if (line?.kind !== 'line') throw new Error('no line');
  return line;
};
async function choose(at: number, value: string): Promise<void> {
  const list = all('section[aria-label="While you try the screens"] select')[at];
  if (!(list instanceof HTMLSelectElement)) throw new Error('no list');
  list.value = value;
  list.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

test('a line between two frames says how the next one comes', async () => {
  const opened = await open({ defaultDiagram: page(true) });
  expect(all('button[aria-label="Try the screens"]')).toHaveLength(1);
  await press(thing('way'), 200, 50);
  await choose(0, 'over');
  expect(wayIn(opened).passage).toEqual({ as: 'over', side: undefined, time: 300 });
  await choose(1, 'bottom');
  expect(wayIn(opened).passage?.side).toBe('bottom');
  // The side of one kind says nothing for another
  await choose(0, 'push');
  expect(wayIn(opened).passage).toEqual({ as: 'push', side: undefined, time: 300 });
  await choose(0, 'none');
  expect(wayIn(opened).passage).toBeUndefined();
});

test('a line between shapes that are no screens has nothing to say about it', async () => {
  await open({ defaultDiagram: page(false) });
  expect(all('button[aria-label="Try the screens"]')).toHaveLength(0);
  await press(thing('way'), 200, 50);
  expect(one('aside section').getAttribute('aria-label')).not.toBeNull();
  expect(all('section[aria-label="While you try the screens"]')).toHaveLength(0);
});
