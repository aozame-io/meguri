import {
  diagramFromWorkflow,
  formOf,
  workflowOf,
  type Diagram,
  type StepKind,
  type StepState,
  type WorkflowRules,
} from 'meguri/react';

export const PEOPLE = { lead: 'Team lead', director: 'Director', accounting: 'Accounting' };
export const nameOf = (id = ''): string =>
  Object.entries(PEOPLE).find(([person]) => person === id)?.[1] ?? 'Nobody yet';

const size = { width: 180, height: 64 };
export const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', size, data: { approver: '' } },
  { name: 'condition', title: 'Condition', size, data: { field: '', over: '0' } },
  { name: 'end', title: 'Done', shape: 'terminator', look: { fill: '#d5e8d4' } },
];

export const firstFlow = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', data: { approver: 'lead' } },
      { id: 'large', kind: 'condition', data: { field: 'amount', over: '1000' } },
      { id: 'director', kind: 'approval', data: { approver: 'director' } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: 'Yes' },
      { id: 'line-4', from: 'large', to: 'done', text: 'No' },
      { id: 'line-5', from: 'director', to: 'done' },
    ],
  },
  { steps: STEPS, direction: 'down' },
);

/** The fields that a condition can ask about. */
export const numbersIn = (form: Diagram) =>
  formOf(form).fields.filter(({ kind }) => kind === 'number');

/** What may be joined in a flow for this form, and what is still wrong with it. */
export const rulesFor = (form: Diagram): WorkflowRules => ({
  steps: STEPS,
  joins: (from, to) => from.kind !== 'end' && to.kind !== 'request',
  check: ({ steps, lines }) => [
    ...(['request', 'end'] as const)
      .filter((name) => !steps.some(({ kind }) => kind === name))
      .map((name) => ({ text: `The flow has no ${name}.` })),
    ...steps.flatMap(({ id, kind, data }) => {
      const next = lines.filter(({ from, to }) => from === id && to !== undefined);
      const answers = next.map(({ text }) => text);
      return [
        ...(kind !== 'end' && next.length === 0
          ? [{ on: id, text: 'Nothing comes after this step.' }]
          : []),
        ...(kind === 'approval' && !Object.hasOwn(PEOPLE, data['approver'] ?? '')
          ? [{ on: id, text: 'Say who approves here.' }]
          : []),
        ...(kind === 'condition' && !numbersIn(form).some((field) => field.id === data['field'])
          ? [{ on: id, text: 'Choose a number of the form.' }]
          : []),
        ...(kind === 'condition' && !(answers.includes('Yes') && answers.includes('No'))
          ? [{ on: id, text: 'This needs a line with Yes and one with No.' }]
          : []),
      ];
    }),
  ],
});

/** What was filled in, by the ids of the fields. */
export type Answers = Readonly<Record<string, string>>;

const DONE: StepState = { fill: '#d5e8d4', stroke: '#2d7600', says: 'Done' };
const WAITING: StepState = { fill: '#fff2cc', stroke: '#9a6700', strokeWidth: 3, says: 'Waiting' };
/** How far a request is after so many approvals, and who it waits for. On your server this comes from there. */
export function wayOf(flow: Diagram, answers: Answers, approvals: number) {
  const { steps, lines } = workflowOf(flow);
  const states: Record<string, StepState> = {};
  let left = approvals;
  let now = steps.find(({ kind }) => kind === 'request');
  while (now !== undefined && !Object.hasOwn(states, now.id)) {
    const { id, kind, data } = now;
    if (kind === 'approval' && left === 0) {
      states[id] = WAITING;
      return { states, waitsFor: nameOf(data['approver']) };
    }
    if (kind === 'approval') left -= 1;
    states[id] = DONE;
    const answer = Number(answers[data['field'] ?? '']) > Number(data['over']) ? 'Yes' : 'No';
    const line = lines.find(
      ({ from, text }) => from === id && (kind !== 'condition' || text === answer),
    );
    now = steps.find((step) => step.id === line?.to);
  }
  return { states, waitsFor: undefined };
}
/** What stands on a step. */
export function saysOf(form: Diagram, kind: string, data: Answers): string | undefined {
  if (kind === 'approval') return nameOf(data['approver']);
  if (kind !== 'condition') return undefined;
  const field = numbersIn(form).find(({ id }) => id === data['field']);
  return field === undefined ? 'Nothing chosen' : `${field.text} over ${data['over'] ?? ''}?`;
}
