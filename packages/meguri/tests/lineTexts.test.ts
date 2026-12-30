/** Several texts on a line: at its ends, in the middle, and where a double click is. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import { plain, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { clear, click, key, onScreen, open, press, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const box = (id: string, x: number): string =>
  vertex(id, id, 'html=1;', `x="${String(x)}" y="100" width="100" height="60"`);
const line = (text: string): string =>
  `<mxCell id="l" value="${text}" style="edgeStyle=none;html=1;" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`;
const joined = async (text = 'has') => {
  const diagram = await readDrawio(fileOf(cells(box('a', 0) + box('b', 500) + line(text))));
  const editor = await open({ defaultDiagram: diagram });
  const texts = (): Shape[] =>
    thingsOf(editor.now()).flatMap((one_) =>
      one_.kind === 'shape' && one_.placed !== undefined ? [one_] : [],
    );
  return { ...editor, texts };
};
const write = async (text: string): Promise<void> => {
  const field = one('.meguri-field');
  field.textContent = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await flush();
};

test('the buttons write at the ends, beside the line', async () => {
  const { now, texts } = await joined();
  await press(thing('l'), 200, 130);
  await click('At the start');
  await write('1');
  await press(thing('l'), 200, 130);
  await click('At the end');
  await write('0..*');
  expect(texts().map(({ text }) => plain(text))).toEqual(['1', '0..*']);
  const [start, end] = texts();
  expect(start?.placed?.x).toBeCloseTo(-0.85);
  expect(end?.placed?.x).toBeCloseTo(0.85);
  expect(start?.placed?.y).toBe(12);
  // It has no size to pull
  expect(all('[data-handle], [data-side], [data-turn]')).toHaveLength(0);
  expect(start?.parent).toBe(thingId('l'));
  const file = writeDrawio(now());
  const again = await readDrawio(file);
  expect(thingsOf(again).filter(({ parent }) => parent === 'l')).toHaveLength(2);
});
test('what is left empty is gone again', async () => {
  const { texts } = await joined();
  await press(thing('l'), 200, 130);
  await click('At the end');
  expect(texts()).toHaveLength(1);
  await write('');
  expect(texts()).toHaveLength(0);
});
test('one step back takes a new text away, and never leaves an empty one', async () => {
  const { texts } = await joined();
  await press(thing('l'), 200, 130);
  await click('At the end');
  await write('1');
  await key('z', { ctrlKey: true });
  expect(texts()).toHaveLength(0);
  await key('y', { ctrlKey: true });
  expect(texts().map(({ text }) => plain(text))).toEqual(['1']);
  await key('z', { ctrlKey: true });
  await press(thing('l'), 200, 130);
  await click('At the end');
  await write('');
  await key('z', { ctrlKey: true });
  expect(texts()).toHaveLength(0);
});
test('in the middle it is the own text of the line, while that has none', async () => {
  const { now, texts } = await joined('');
  await press(thing('l'), 200, 130);
  await click('In the middle');
  await write('owns');
  expect(texts()).toHaveLength(0);
  expect(thingsOf(now()).find(({ id }) => id === 'l')?.text).toMatchObject([{ text: 'owns' }]);
});
test('a double click in the middle of a line writes on it, though its handle is there', async () => {
  const { now, texts } = await joined('');
  await press(thing('l'), 300, 130);
  const [clientX, clientY] = onScreen(300, 130);
  await press(one('[data-bend]'), 300, 130);
  one('[data-bend]').dispatchEvent(
    new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX, clientY }),
  );
  await flush();
  await write('Yes');
  expect(texts()).toHaveLength(0);
  expect(thingsOf(now()).map(({ id }) => id)).toHaveLength(3);
  expect(thingsOf(now()).find(({ id }) => id === 'l')?.text).toMatchObject([{ text: 'Yes' }]);
});
test('no arrow for the next shape stands over a line that comes in', async () => {
  await joined();
  const sides = (): (string | undefined)[] => all('[data-side]').map((el) => el.dataset['side']);
  await press(thing('b'), 550, 130);
  expect(sides()).toEqual(['n', 'e', 's']);
  // Where a line goes out, there may be another one
  await press(thing('a'), 50, 130);
  expect(sides()).toEqual(['n', 'e', 's', 'w']);
});
test('a double click away from the text of a line writes another one there', async () => {
  const { texts } = await joined();
  const twice = async (x: number): Promise<void> => {
    await press(thing('l'), x, 130);
    const [clientX, clientY] = onScreen(x, 130);
    thing('l').dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX, clientY }),
    );
    await flush();
  };
  await twice(300);
  expect(texts()).toHaveLength(0);
  await write('has');
  await twice(200);
  await write('new');
  expect(texts().map(({ placed }) => placed)).toEqual([{ x: -0.5, y: 0 }]);
});
