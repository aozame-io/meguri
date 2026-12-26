/** An app that has requests approved: the steps it knows, and the way of a claim for expenses. */
import {
  diagramFromWorkflow,
  type StepKind,
  type StepState,
  type StepStates,
  type WorkflowOptions,
} from 'meguri/preact';

export const approvalSteps: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', data: { approver: 'lead' } },
  { name: 'condition', title: 'Condition', shape: 'rhombus', look: { fill: '#fff2cc' } },
  { name: 'notice', title: 'Notice', shape: 'document' },
  { name: 'end', title: 'Done', shape: 'terminator', look: { fill: '#d5e8d4' } },
];

export const expenses = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', text: 'Team lead' },
      { id: 'large', kind: 'condition', text: 'Over 1,000?' },
      { id: 'director', kind: 'approval', text: 'Director', data: { approver: 'director' } },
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
  { steps: approvalSteps, direction: 'down' },
);

/** A claim that is not drawn to its end yet. */
export const unfinished = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', text: 'Team lead' },
      { id: 'large', kind: 'condition', text: 'Over 1,000?' },
      { id: 'director', kind: 'approval', text: 'Director', data: { approver: '' } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: 'Yes' },
      { id: 'line-4', from: 'large', to: 'done' },
    ],
  },
  { steps: approvalSteps, direction: 'down' },
);

/** Nothing goes into a request, and nothing on from the end. */
export const joins: WorkflowOptions['joins'] = (from, to) =>
  from.kind !== 'end' && to.kind !== 'request';

export const check: WorkflowOptions['check'] = ({ steps, lines }) => [
  ...steps.flatMap(({ id, kind, text, data }) => [
    ...(kind === 'end' || lines.some(({ from }) => from === id)
      ? []
      : [{ on: id, text: `Nothing comes after “${text}”.` }]),
    ...(kind === 'approval' && data['approver'] === ''
      ? [{ on: id, text: `Nobody approves at “${text}”.` }]
      : []),
  ]),
  ...lines.flatMap(({ id, from, text }) =>
    text === '' && steps.some((step) => step.id === from && step.kind === 'condition')
      ? [{ on: id, text: 'Say when this way is taken.' }]
      : [],
  ),
];

const DONE: StepState = { fill: '#d5e8d4', stroke: '#2d7600' };
const LATER: StepState = { opacity: 0.45 };
/** A claim that waits for the director. */
export const progress: StepStates = {
  start: { ...DONE, says: 'Sent' },
  'line-1': { stroke: '#2d7600', strokeWidth: 2 },
  lead: { ...DONE, says: 'Approved' },
  'line-2': { stroke: '#2d7600', strokeWidth: 2 },
  large: DONE,
  'line-3': { stroke: '#2d7600', strokeWidth: 2 },
  director: { fill: '#fff2cc', stroke: '#9a6700', strokeWidth: 3, says: 'Waiting' },
  'line-4': LATER,
  'line-5': LATER,
  done: LATER,
};
