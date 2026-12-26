/** An app that has requests approved: the steps it knows, and the way of a claim for expenses. */
import { diagramFromWorkflow, type StepKind } from 'meguri/preact';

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
