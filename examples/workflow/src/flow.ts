import {
  diagramFromWorkflow,
  readDiagram,
  writeDiagram,
  type Diagram,
  type StepKind,
  type WorkflowOptions,
} from 'meguri/react';

export const PEOPLE = { lead: 'Team lead', director: 'Director', accounting: 'Accounting' };

export const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', data: { approver: '' } },
  {
    name: 'condition',
    title: 'Condition',
    shape: 'rhombus',
    look: { fill: '#fff2cc' },
    data: { over: '1000' },
  },
  { name: 'end', title: 'Paid', shape: 'terminator' },
];

/** Nothing goes into a request, and nothing on from the end. */
export const joins: WorkflowOptions['joins'] = (from, to) =>
  from.kind !== 'end' && to.kind !== 'request';

export const check: WorkflowOptions['check'] = ({ steps, lines }) =>
  steps.flatMap(({ id, kind, text, data }) => {
    const next = lines.filter(({ from, to }) => from === id && to !== undefined);
    const answers = next.map((line) => line.text);
    return [
      ...(kind !== 'end' && next.length === 0
        ? [{ on: id, text: `Nothing comes after “${text}”.` }]
        : []),
      ...(kind === 'approval' && !Object.hasOwn(PEOPLE, data['approver'] ?? '')
        ? [{ on: id, text: `Say who approves at “${text}”.` }]
        : []),
      ...(kind === 'condition' && !(answers.includes('Yes') && answers.includes('No'))
        ? [{ on: id, text: `“${text}” needs a line with Yes and one with No.` }]
        : []),
    ];
  });

const first = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', text: 'Team lead', data: { approver: 'lead' } },
      { id: 'large', kind: 'condition', text: 'Over 1000?' },
      { id: 'director', kind: 'approval', text: 'Director', data: { approver: 'director' } },
      { id: 'paid', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: 'Yes' },
      { id: 'line-4', from: 'large', to: 'paid', text: 'No' },
      { id: 'line-5', from: 'director', to: 'paid' },
    ],
  },
  { steps: STEPS, direction: 'down' },
);

// Kept in this browser. To keep it on your server, change these two
export async function load(): Promise<Diagram> {
  const kept = localStorage.getItem('expenses');
  return kept === null ? first : readDiagram(kept);
}
export function save(diagram: Diagram): void {
  localStorage.setItem('expenses', writeDiagram(diagram));
}
