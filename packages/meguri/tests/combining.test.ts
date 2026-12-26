/** Making one shape of several, in the panel. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, click, drag, key, open, press, shape, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const CUT = 'Cut the front ones out of the back one';
const drawing = (...more: string[]) =>
  readDrawio(
    fileOf(
      cells(
        [
          vertex(
            'back',
            'Ring',
            'html=1;fillColor=#ffcc00;',
            'x="0" y="0" width="100" height="80"',
          ),
          vertex('front', 'Hole', 'ellipse;html=1;', 'x="30" y="20" width="40" height="40"'),
          ...more,
        ].join(''),
      ),
    ),
  );
const FAR = vertex('far', 'Far', 'html=1;', 'x="300" y="0" width="80" height="40"');
async function chooseAll(): Promise<void> {
  canvas().focus();
  await key('a', { ctrlKey: true });
}

test('the shape at the back is cut by the others, and keeps its look, its text and the lines', async () => {
  const editor = await open({ defaultDiagram: await drawing() });
  await chooseAll();
  await click(CUT);
  expect(thingsOf(editor.now())).toHaveLength(1);
  const made = shape(editor.now(), 'back');
  expect(made).toMatchObject({
    text: [{ text: 'Ring' }],
    look: { fill: '#ffcc00' },
    box: { x: 0, y: 0, width: 100, height: 80 },
    way: { starts: [4], closed: true },
  });
  expect(made.way?.knots).toHaveLength(8);
  [
    await readDrawio(writeDrawio(editor.now())),
    await readDiagram(writeDiagram(editor.now())),
  ].forEach((again) => {
    expect(shape(again, 'back').way).toEqual(made.way);
  });
  await click('Undo');
  expect(thingsOf(editor.now())).toHaveLength(2);
});

test('says when nothing would be left, and changes nothing', async () => {
  const editor = await open({ defaultDiagram: await drawing(FAR) });
  await chooseAll();
  await click('Keep only what overlaps');
  expect(thingsOf(editor.now())).toHaveLength(3);
  expect(all('[role="status"]').some((said) => said.textContent.startsWith('Nothing would'))).toBe(
    true,
  );
});

test('is not there for a text, a container or a line', async () => {
  const text = vertex('t', 'Text', 'text;html=1;', 'x="300" y="0" width="80" height="40"');
  await open({ defaultDiagram: await drawing(text) });
  await chooseAll();
  expect(all('button').some((button) => button.getAttribute('aria-label') === 'Unite')).toBe(false);
});

test('the menu makes a mask of the shape furthest back, and takes it away again', async () => {
  const editor = await open({ defaultDiagram: await drawing() });
  await chooseAll();
  await click('Order and groups');
  await click('Mask with the back one');
  expect(shape(editor.now(), 'back').masks).toBe(true);
  expect(all('[data-thing="back"]')).toHaveLength(0);
  expect(all('[id^="meguri-cut-"]').length).toBeGreaterThan(0);
  await click('Remove the mask');
  expect(shape(editor.now(), 'back').masks).toBeUndefined();
  expect(all('[data-thing="back"]')).toHaveLength(1);
});

test('what it was made of moves with the pointer and the keys, and the way it is made can change', async () => {
  const editor = await open({ defaultDiagram: await drawing() });
  await chooseAll();
  await click(CUT);
  expect(one(`[aria-label="${CUT}"]`).getAttribute('aria-pressed')).toBe('true');
  await click('Move the shapes in it');
  expect(all('[data-piece]')).toHaveLength(2);
  const before = editor.edits();
  await drag(one('[data-piece="1"]'), [
    [50, 40],
    [70, 40],
    [100, 40],
  ]);
  expect(editor.edits()).toBe(before + 1);
  // The hole is at the edge now, so it is a bay
  expect(shape(editor.now(), 'back').way?.starts).toBeUndefined();
  expect(all('[data-part="piece-chosen"]')).toHaveLength(1);
  await key('ArrowLeft');
  await key('ArrowRight');
  await click('Unite');
  expect(shape(editor.now(), 'back').box.width).toBeCloseTo(120, 1);
  await key('Escape');
  expect(all('[data-part="piece-chosen"]')).toHaveLength(0);
  await key('Escape');
  expect(all('[data-piece]')).toHaveLength(0);
  await key('Enter');
  expect(all('[data-piece]')).toHaveLength(2);
  await key('Tab');
  await key('Delete');
  expect(shape(editor.now(), 'back').box.width).toBeCloseTo(40, 1);
  expect(shape(editor.now(), 'back').way?.made).toBeUndefined();
});
test('a press beside it ends that, and it can be taken apart', async () => {
  const editor = await open({ defaultDiagram: await drawing() });
  await chooseAll();
  await click('Unite');
  await click('Move the shapes in it');
  await press(canvas(), 400, 400);
  expect(all('[data-piece]')).toHaveLength(0);
  await chooseAll();
  await click('Take apart');
  expect(thingsOf(editor.now())).toHaveLength(2);
  await click('Cut into pieces');
  expect(thingsOf(editor.now())).toHaveLength(2);
  expect(shape(editor.now(), 'back').way?.starts).toHaveLength(1);
});
