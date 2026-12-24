import { expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { createStage } from '../src/editor/stage';
import { newDiagram } from '../src/model';

setupDom();

// The panels take their room a moment after the stage is made: a click would meet a shape that is moving away
test('the drawing is not on the screen before it is told to appear', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  let states = 0;
  const stage = createStage(host, {
    diagram: newDiagram('Page 1'),
    fixed: false,
    words: () => ({ newText: 'Text', typing: 'Text' }),
    onChange: () => undefined,
    onState() {
      states += 1;
    },
    save: () => undefined,
    noPicture: () => undefined,
    search: () => undefined,
    whole: null,
  });
  stage.commands.add('rectangle', { x: 0, y: 0 });
  await flush();
  await flush();
  expect(host.querySelectorAll('[data-thing]')).toHaveLength(0);
  expect(states).toBe(0);
  stage.appear();
  await flush();
  expect(host.querySelectorAll('[data-thing]')).toHaveLength(1);
  expect(states).toBeGreaterThan(0);
  stage.destroy();
});

test('a stage for looking needs nothing but the drawing, and leaves Ctrl+F to the browser', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const drawing = newDiagram('Page 1');
  const stage = createStage(host, { diagram: drawing, fixed: true });
  stage.appear();
  await flush();
  expect([...host.querySelectorAll('svg')].map((svg) => svg.getAttribute('class'))).toEqual([
    'meguri-paper',
    'meguri-over',
  ]);
  const find = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
  host.dispatchEvent(find);
  expect(find.defaultPrevented).toBe(false);
  stage.commands.add('rectangle', { x: 0, y: 0 });
  expect(stage.editor.diagram()).toBe(drawing);
  stage.destroy();
  expect(host.childElementCount).toBe(0);
});
