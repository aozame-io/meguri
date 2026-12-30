/** Steps in the editor: the next one from an arrow, and what the app changes of them. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import {
  diagramFromWorkflow,
  DiagramError,
  workflowOf,
  type StepKind,
  type WorkflowRules,
} from '../src/index';
import { stepStamp } from '../src/internal';
import { joinsIn } from '../src/workflow/joining';
import { thingId, thingIds } from './ids';

const APPROVAL: StepKind = { name: 'approval', title: 'Approval', data: { approver: 'lead' } };
const steps: StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator' },
  APPROVAL,
  { name: 'condition', title: 'Condition', shape: 'rhombus' },
];
const nothing = (): void => undefined;
function start(more: Partial<WorkflowRules> = {}) {
  const first = diagramFromWorkflow(
    {
      steps: [
        { id: 'a', kind: 'request' },
        { id: 'b', kind: 'approval', data: { approver: 'lead', days: '3' } },
      ],
      lines: [{ id: 'ab', from: thingId('a'), to: thingId('b') }],
    },
    { steps },
  );
  const editor = createEditor(first, { measure: guessed, onChange: nothing, onDraw: nothing });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: nothing,
    workflow: () => ({ steps, ...more }),
  });
  return { editor, commands, now: () => workflowOf(editor.diagram()) };
}

test('after a start comes something to do, and after that the same again', () => {
  const { commands, now } = start();
  commands.continue('s', thingId('a'));
  commands.continue('e', thingId('b'));
  const [afterStart, afterApproval] = now().steps.slice(2);
  expect(afterStart).toMatchObject({ kind: 'approval', text: 'Approval' });
  // As the kind says, and not as the step before it was set
  expect(afterApproval).toMatchObject({ kind: 'approval', data: { approver: 'lead' } });
  expect(afterApproval?.data).not.toHaveProperty('days');
  expect(now().lines).toHaveLength(3);
});

test('one step or line that is chosen is told', () => {
  const { editor, commands } = start();
  expect(commands.chosenStep()).toBeUndefined();
  editor.select(thingIds('b'));
  expect(commands.chosenStep()).toMatchObject({ id: 'b', kind: 'approval' });
  editor.select(thingIds('ab'));
  expect(commands.chosenStep()).toMatchObject({ from: 'a', to: 'b' });
  editor.select(thingIds('a', 'b'));
  expect(commands.chosenStep()).toBeUndefined();
});

test('data that is not named stays, and typing is one step back', () => {
  const { editor, commands, now } = start();
  commands.changeStep('b', { data: { approver: 'd' } });
  commands.changeStep('b', { data: { approver: 'director' } });
  expect(now().steps[1]?.data).toEqual({ approver: 'director', days: '3' });
  editor.undo();
  expect(now().steps[1]?.data).toEqual({ approver: 'lead', days: '3' });
  commands.changeStep('b', { text: 'Director', data: { days: undefined } });
  expect(now().steps[1]).toMatchObject({ text: 'Director', data: { approver: 'lead' } });
  commands.changeStep('ab', { data: { when: 'always' } });
  expect(now().lines[0]?.data).toEqual({ when: 'always' });
  expect(() => commands.changeStep('b', { data: { 'no name': '' } })).toThrow(DiagramError);
  // The kind is not for the app to change here
  expect(now().steps[1]?.kind).toBe('approval');
});

test('two presses put two steps beside each other', () => {
  const { commands, now } = start();
  commands.addToMiddle(stepStamp(APPROVAL, guessed));
  commands.addToMiddle(stepStamp(APPROVAL, guessed));
  const [one, two] = now()
    .steps.slice(-2)
    .map(({ box }) => box);
  expect(one).not.toEqual(two);
});

const [request, , condition] = steps;
const JOINS: Partial<WorkflowRules> = {
  // Nothing comes after a condition, and no approval after another
  joins: (from, to) => from.kind !== 'condition' && from.kind !== to.kind,
  check: ({ lines, steps: all }) =>
    all.flatMap(({ id }) =>
      lines.some(({ from }) => from === id) ? [] : [{ on: id, text: `Nothing after ${id}` }],
    ),
};

test('what comes next is something that the app lets come there', () => {
  const { commands, now } = start(JOINS);
  commands.continue('e', thingId('b'));
  expect(now().steps[2]?.kind).toBe(request?.name);
  expect(commands.goesOn('b')).toBe(true);
  if (condition === undefined) throw new Error('no condition');
  commands.addToMiddle(stepStamp(condition, guessed));
  const last = thingId(now().steps.at(-1)?.id ?? '');
  expect(commands.goesOn(last)).toBe(false);
  commands.continue('e', last);
  expect(now().steps).toHaveLength(4);
});

test('only two steps can be refused', () => {
  const { editor } = start();
  const may = joinsIn(editor.page(), { steps, joins: () => false });
  expect(may({ from: 'a', to: 'b' })).toBe(false);
  expect(may({ from: 'a', to: undefined })).toBe(true);
  expect(may({ from: undefined, to: 'b' })).toBe(true);
  expect(joinsIn(editor.page(), undefined)({ from: 'a', to: 'b' })).toBe(true);
});

test('what is wrong is asked again after an edit, and not before', () => {
  let times = 0;
  const { editor, commands } = start({
    check(workflow) {
      times += 1;
      return JOINS.check?.(workflow) ?? [];
    },
  });
  expect(commands.problems()).toEqual([{ on: 'b', text: 'Nothing after b' }]);
  commands.problems();
  editor.select(thingIds('b'));
  commands.problems();
  expect(times).toBe(1);
  commands.continue('e', thingId('b'));
  expect(commands.problems()).toHaveLength(1);
  expect(commands.problems()[0]?.on).not.toBe('b');
  expect(times).toBe(2);
});
