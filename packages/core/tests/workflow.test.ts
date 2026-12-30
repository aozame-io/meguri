/** A drawing as the steps and lines that an app runs, and a drawing made of those. */
import { describe, expect, test } from 'bun:test';

import {
  diagramFromWorkflow,
  readDiagram,
  workflowOf,
  writeDiagram,
  type Diagram,
  type StepKind,
  type Thing,
} from '../src/index';
import { thingId } from './ids';

const STEPS: StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', data: { approver: 'manager' } },
  { name: 'condition', title: 'Condition', shape: 'rhombus' },
  { name: 'end', title: 'Done', shape: 'terminator' },
];
const EXPENSE = {
  steps: [
    { id: '0', kind: 'request' },
    { id: '1', kind: 'approval', text: 'Team lead', data: { approver: 'lead' } },
    { id: '2', kind: 'condition', text: 'Over 1,000?' },
    { id: '3', kind: 'approval', text: 'Director' },
    { id: '4', kind: 'end' },
  ],
  lines: [
    { from: thingId('0'), to: thingId('1') },
    { from: thingId('1'), to: thingId('2') },
    {
      id: 'yes',
      from: thingId('2'),
      to: thingId('3'),
      text: 'Yes',
      data: { when: 'amount > 1000' },
    },
    { id: 'no', from: thingId('2'), to: thingId('4'), text: 'No' },
    { from: thingId('3'), to: thingId('4') },
  ],
};
const expense = diagramFromWorkflow(EXPENSE, { steps: STEPS });

const changed = (diagram: Diagram, change: (thing: Thing) => Thing): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({ ...page, things: page.things.map(change) })),
});
const shapesOf = ({ pages }: Diagram) =>
  (pages[0]?.things ?? []).filter((thing) => thing.kind === 'shape');

describe('a drawing of a workflow', () => {
  test('has a shape for each step, as its kind says', () => {
    const [request, lead] = shapesOf(expense);
    expect(request).toMatchObject({ id: '0', shape: 'terminator', text: [{ text: 'Request' }] });
    expect(request?.look.fill).toBe('#dae8fc');
    expect(lead?.data).toEqual([
      { name: 'step', value: 'approval' },
      { name: 'approver', value: 'lead' },
    ]);
    expect(shapesOf(expense)[3]?.data).toContainEqual({ name: 'approver', value: 'manager' });
  });

  test('goes to the right, or down', () => {
    const places = (diagram: Diagram, side: 'x' | 'y'): number[] =>
      workflowOf(diagram).steps.map(
        ({ box }) => box[side] + box[side === 'x' ? 'width' : 'height'] / 2,
      );
    const across = places(expense, 'x');
    expect(across).toEqual(across.toSorted((a, b) => a - b));
    const down = places(diagramFromWorkflow(EXPENSE, { steps: STEPS, direction: 'down' }), 'y');
    expect(down).toEqual(down.toSorted((a, b) => a - b));
  });

  test('leaves the steps where the app says', () => {
    const box = { x: 40, y: 20, width: 200, height: 90 };
    const steps = [{ id: 'a', kind: 'approval', box }];
    expect(workflowOf(diagramFromWorkflow({ steps, lines: [] }, { steps: STEPS })).steps).toEqual([
      { id: 'a', kind: 'approval', text: 'Approval', data: { approver: 'manager' }, box },
    ]);
  });

  test('keeps a kind that the app does not have any more', () => {
    const steps = [{ id: 'a', kind: 'fax' }];
    const old = diagramFromWorkflow({ steps, lines: [] }, { steps: STEPS });
    expect(workflowOf(old).steps[0]).toMatchObject({ kind: 'fax', text: 'fax' });
  });

  test.each([
    [
      'two of one id',
      { steps: EXPENSE.steps, lines: [{ id: '0', from: '1', to: '2' }] },
      'the id 0',
    ],
    ['a line to nowhere', { steps: [], lines: [{ from: 'x', to: 'y' }] }, 'ends at x'],
    [
      'a name that no file can hold',
      { steps: [{ id: 'a', kind: 'end', data: { 'sent to': 'x' } }], lines: [] },
      'called sent to',
    ],
  ])('is refused with %s', (_, workflow, message) => {
    expect(() => diagramFromWorkflow(workflow, { steps: STEPS })).toThrow(message);
  });
});

describe('the workflow in a drawing', () => {
  test('has the steps, the lines and their data', () => {
    const { steps, lines } = workflowOf(expense);
    expect(steps.map(({ id, kind, text }) => [id, kind, text])).toEqual([
      ['0', 'request', 'Request'],
      ['1', 'approval', 'Team lead'],
      ['2', 'condition', 'Over 1,000?'],
      ['3', 'approval', 'Director'],
      ['4', 'end', 'Done'],
    ]);
    expect(lines.map(({ from, to }) => [from, to])).toEqual(
      EXPENSE.lines.map(({ from, to }) => [from, to]),
    );
    expect(lines[2]).toEqual({
      id: 'yes',
      from: '2',
      to: '3',
      text: 'Yes',
      data: { when: 'amount > 1000' },
    });
  });

  test.each(['json', 'drawio'] as const)('is the same after it was saved as %s', async (format) => {
    const back = await readDiagram(writeDiagram(expense, format));
    expect(workflowOf(back)).toEqual(workflowOf(expense));
  });

  test('makes the same drawing again', () => {
    const { steps, lines } = workflowOf(expense);
    const again = diagramFromWorkflow({ steps, lines }, { steps: STEPS });
    expect(workflowOf(again)).toEqual({ steps, lines });
  });

  test('says where a line leads nowhere, and still makes a drawing of it', () => {
    const loose = changed(expense, (thing) =>
      thing.id === 'no' && thing.kind === 'line'
        ? { ...thing, to: { thing: undefined, at: undefined, point: { x: 0, y: 0 } } }
        : thing,
    );
    const workflow = workflowOf(loose);
    expect(workflow.lines[3]).toMatchObject({ from: '2', to: undefined });
    expect(workflowOf(diagramFromWorkflow(workflow, { steps: STEPS }))).toEqual(workflow);
  });

  test('leaves out what is no step', () => {
    const noted = changed(expense, (thing) =>
      thing.id === '4' ? { ...thing, data: undefined } : thing,
    );
    const { steps, lines } = workflowOf(noted);
    expect(steps).toHaveLength(4);
    expect(lines.map(({ to }) => to)).toEqual(['1', '2', '3', undefined, undefined]);
  });

  test('is that of the page asked for', () => {
    expect(() => workflowOf(expense, 1)).toThrow(RangeError);
  });
});
