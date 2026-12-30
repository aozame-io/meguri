/** The editor with the workflows of an app: its steps in the list, and what it asks of them in the panel. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { diagramFromWorkflow, workflowOf, type StepKind } from '../../core/src/index';
import { thingId } from '../../core/tests/ids';
import type { WorkflowOptions } from '../src/workflow';
import {
  canvas,
  clear,
  click,
  drag,
  onScreen,
  open,
  pointer,
  press,
  said,
  thing,
} from './editorStage';

setupDom();
afterEach(clear);

const steps: StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator' },
  { name: 'approval', title: 'Approval', data: { approver: '' } },
];
const defaultDiagram = diagramFromWorkflow(
  {
    steps: [
      { id: 'a', kind: 'request' },
      { id: 'b', kind: 'approval' },
    ],
    lines: [{ id: 'ab', from: thingId('a'), to: thingId('b') }],
  },
  { steps },
);
const start = (more: Partial<WorkflowOptions> = {}) =>
  open({ defaultDiagram, workflow: { steps, ...more } });
const choose = async (id: string): Promise<void> => {
  const place = workflowOf(defaultDiagram).steps.find((step) => step.id === id)?.box;
  await press(thing(id), (place?.x ?? 0) + 10, (place?.y ?? 0) + 10);
};
const namesIn = (selector: string): (string | null)[] =>
  all(`${selector} button, ${selector} summary`).map(
    (button) => button.getAttribute('aria-label') ?? button.textContent,
  );
const panel = (): HTMLElement => one('aside[aria-label="Format"]');

test('only the steps of the app can be put on the page', async () => {
  const { now } = await start();
  expect(namesIn('ul[aria-label="Steps"]')).toEqual(['Request', 'Approval']);
  expect(all('button[aria-label="Diamond"]')).toHaveLength(0);
  expect(namesIn('[aria-label="Diagram tools"]')).not.toContain('Freehand');
  expect(document.body.textContent).not.toContain('Insert from text');
  await click('Approval');
  expect(workflowOf(now()).steps[2]).toMatchObject({ kind: 'approval', data: { approver: '' } });
});

test('each piece of data has a field, where the app has none of its own', async () => {
  const { now } = await start();
  await choose('b');
  expect(panel().textContent).toContain('Approval');
  const field = panel().querySelector('input');
  if (field === null) throw new Error('no field');
  field.value = 'lead';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(workflowOf(now()).steps[1]?.data).toEqual({ approver: 'lead' });
  await choose('a');
  expect(panel().textContent).toBe('RequestNothing to set here.');
});

test('the app draws what it asks, and gets the step', async () => {
  const seen: string[] = [];
  const { now } = await start({
    settings(chosen, change) {
      seen.push(chosen.id);
      if (chosen.id === 'b' && chosen.data['approver'] === '')
        queueMicrotask(() => change({ text: 'Lead', data: { approver: 'lead' } }));
      return `Who approves ${chosen.text}?`;
    },
  });
  await choose('b');
  await flush();
  expect(seen).toContain('b');
  expect(workflowOf(now()).steps[1]).toMatchObject({ text: 'Lead', data: { approver: 'lead' } });
  expect(panel().textContent).toContain('Who approves Lead?');
});

const middleOf = (id: string): [number, number] => {
  const box = workflowOf(defaultDiagram).steps.find((step) => step.id === id)?.box;
  if (box === undefined) throw new Error(`no step ${id}`);
  return [box.x + box.width / 2, box.y + box.height / 2];
};

test('a line that the app refuses is not made, and one that is there stays as it is', async () => {
  const { now, edits } = await start({ joins: (from, to) => from.id === 'a' && to.id === 'b' });
  await click('Draw a line');
  await drag(thing('b'), [middleOf('b'), [0, 300], middleOf('a')]);
  expect(edits()).toBe(0);
  await drag(thing('a'), [middleOf('a'), [0, 300], middleOf('b')]);
  expect(workflowOf(now()).lines).toHaveLength(2);
  // Its end is taken back to where it began
  await drag(one('[data-end="to"]'), [middleOf('b'), [0, 300], middleOf('a')]);
  expect(edits()).toBe(1);
});

test('the step that a line cannot end at is marked while it is drawn', async () => {
  await start({ joins: () => false });
  await click('Draw a line');
  const at = (id: string): [number, number] => onScreen(...middleOf(id));
  pointer('pointerdown', thing('b'), at('b'));
  pointer('pointermove', canvas(), at('a'));
  await flush();
  expect(all('[data-part="refused"]')).toHaveLength(1);
  expect(all('[data-part="target"]')).toHaveLength(0);
  pointer('pointerup', canvas(), at('a'));
  await flush();
  expect(all('[data-part="refused"]')).toHaveLength(0);
});

test('what is wrong is marked, listed and said', async () => {
  await start({
    check: ({ steps: all_ }) => [
      { text: 'There is no end' },
      ...all_.flatMap(({ id, data }) =>
        data['approver'] === '' ? [{ on: id, text: 'Nobody approves here' }] : [],
      ),
    ],
  });
  expect(all('[data-part="problem"]').map((sign) => sign.dataset['on'])).toEqual(['b']);
  expect(panel().textContent).toContain('There is no end');
  await click('Nobody approves here');
  expect(panel().textContent).toContain('Nobody approves here');
  expect(panel().textContent).not.toContain('There is no end');
  expect(said()).toContain('Nobody approves here');
});
