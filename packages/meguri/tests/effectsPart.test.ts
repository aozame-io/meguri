/** The part of the format panel for shadows, blurs and the mixing of colors. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { EFFECTS } from '../../core/src/effects';
import { readDrawio } from '../../core/src/file/read';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, click, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const PART = 'section[aria-label="Effects and mixing"]';
const opened = async (style = ''): Promise<Opened> => {
  const second = vertex('b', 'Two', 'html=1;', 'x="300" y="0" width="80" height="40"');
  const got = await open({
    defaultDiagram: await readDrawio(
      fileOf(cells(vertex('a', 'One', `html=1;${style}`, BOX) + second)),
    ),
  });
  await press(thing('a'), 60, 30);
  return got;
};
async function give(label: string, value: string, at = 0): Promise<void> {
  const rows = all(`${PART} label`).filter((row) => row.textContent.trim().startsWith(label));
  const to = rows[at]?.querySelector('input, select');
  if (!(to instanceof HTMLInputElement || to instanceof HTMLSelectElement))
    throw new TypeError(`no field ${label}`);
  to.value = value;
  const kind = to instanceof HTMLSelectElement ? 'change' : 'input';
  to.dispatchEvent(new Event(kind, { bubbles: true }));
  await flush();
}

test('adds effects on top, changes one and takes it away', async () => {
  const { now } = await opened();
  const effects = (): unknown => shape(now(), 'a').look.effects;
  await click('Add an effect');
  await click('Add an effect');
  await give('Kind', 'inner');
  await give('Spread', '7');
  expect(effects()).toEqual([{ ...EFFECTS.shadow, as: 'inner', spread: 7 }, EFFECTS.shadow]);
  await give('Shadow X', '-3', 1);
  expect(effects()).toMatchObject([{ x: 0 }, { x: -3 }]);
  await click('Remove effect 1');
  expect(effects()).toEqual([{ ...EFFECTS.shadow, x: -3 }]);
  await click('Remove effect 1');
  expect(effects()).toBeUndefined();
});
test('a blur has only its blur, and a shadow that comes from it the usual look', async () => {
  const { now } = await opened('meguriEffects=shadow #ff0000 1 9 9 9 9;');
  await give('Kind', 'blur');
  expect(all(`${PART} label`).map((row) => row.textContent.trim())).not.toContain('Spread');
  await give('Blur', '20');
  expect(shape(now(), 'a').look.effects).toEqual([{ ...EFFECTS.blur, blur: 20 }]);
  await give('Kind', 'shadow');
  expect(shape(now(), 'a').look.effects).toEqual([EFFECTS.shadow]);
});
test('hides one, which stays hidden as another kind, and moves one up', async () => {
  const { now } = await opened('meguriEffects=shadow #ff0000 1 0 0 0 0|blur 4;');
  await click('Hide effect 1');
  await give('Kind', 'blur');
  expect(shape(now(), 'a').look.effects).toMatchObject([{ as: 'blur', off: true }, { blur: 4 }]);
  await click('Move effect 2 up');
  expect(shape(now(), 'a').look.effects).toMatchObject([{ blur: 4 }, { as: 'blur', off: true }]);
});
test('mixes the colors of all that is chosen, and goes back to the usual way', async () => {
  const { now } = await opened('meguriEffects=blur 3;');
  canvas().focus();
  await key('a', { ctrlKey: true });
  await give('Mix with below', 'color-burn');
  expect(['a', 'b'].map((id) => shape(now(), id).look.mix)).toEqual(['color-burn', 'color-burn']);
  expect(shape(now(), 'a').look.effects).toHaveLength(1);
  await give('Mix with below', 'normal');
  expect(shape(now(), 'a').look.mix).toBeUndefined();
});
test('no more than eight', async () => {
  await opened(`meguriEffects=${Array.from({ length: 8 }, () => 'blur 1').join('|')};`);
  expect(all(`${PART} button[aria-label="Add an effect"]`)).toHaveLength(0);
  expect(all(`${PART} [role="group"]`)).toHaveLength(8);
});
