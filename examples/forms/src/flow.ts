import {
  diagramFromWorkflow,
  formOf,
  workflowOf,
  type Diagram,
  type StepKind,
  type StepState,
  type WorkflowRules,
} from 'meguri/react';

import { say } from './words';

export const PEOPLE = {
  lead: say('Team lead', 'チームリーダー'),
  director: say('Director', '部長'),
  accounting: say('Accounting', '経理'),
};
export const nameOf = (id = ''): string =>
  Object.entries(PEOPLE).find(([person]) => person === id)?.[1] ?? say('Nobody yet', '未定');
/** What stands on the two lines after a condition. */
export const YES = say('Yes', 'はい');
export const NO = say('No', 'いいえ');

const size = { width: 180, height: 64 };
export const STEPS: readonly StepKind[] = [
  {
    name: 'request',
    title: say('Request', '申請'),
    shape: 'terminator',
    look: { fill: '#dae8fc' },
  },
  { name: 'approval', title: say('Approval', '承認'), size, data: { approver: '' } },
  { name: 'condition', title: say('Condition', '条件'), size, data: { field: '', over: '0' } },
  { name: 'end', title: say('Done', '完了'), shape: 'terminator', look: { fill: '#d5e8d4' } },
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
      { id: 'line-3', from: 'large', to: 'director', text: YES },
      { id: 'line-4', from: 'large', to: 'done', text: NO },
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
    ...STEPS.filter(({ name }) => name === 'request' || name === 'end')
      .filter(({ name }) => !steps.some(({ kind }) => kind === name))
      .map(({ title }) => ({
        text: say(`There is no step “${title}”.`, `「${title}」の手順がありません。`),
      })),
    ...steps.flatMap(({ id, kind, data }) => {
      const next = lines.filter(({ from, to }) => from === id && to !== undefined);
      const answers = next.map(({ text }) => text);
      return [
        ...(kind !== 'end' && next.length === 0
          ? [{ on: id, text: say('Nothing comes after this step.', 'この手順の次がありません。') }]
          : []),
        ...(kind === 'approval' && !Object.hasOwn(PEOPLE, data['approver'] ?? '')
          ? [{ on: id, text: say('Say who approves here.', 'だれが承認するかを選んでください。') }]
          : []),
        ...(kind === 'condition' && !numbersIn(form).some((field) => field.id === data['field'])
          ? [
              {
                on: id,
                text: say('Choose a number of the form.', 'フォームの数の欄を選んでください。'),
              },
            ]
          : []),
        ...(kind === 'condition' && !(answers.includes(YES) && answers.includes(NO))
          ? [
              {
                on: id,
                text: say(
                  'This needs a line with Yes and one with No.',
                  '「はい」の線と「いいえ」の線が要ります。',
                ),
              },
            ]
          : []),
      ];
    }),
  ],
});

/** What was filled in, by the ids of the fields. */
export type Answers = Readonly<Record<string, string>>;

const DONE: StepState = { fill: '#d5e8d4', stroke: '#2d7600', says: say('Done', '済み') };
const WAITING: StepState = {
  fill: '#fff2cc',
  stroke: '#9a6700',
  strokeWidth: 3,
  says: say('Waiting', '承認待ち'),
};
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
    const answer = Number(answers[data['field'] ?? '']) > Number(data['over']) ? YES : NO;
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
  if (field === undefined) return say('Nothing chosen', '未設定');
  const over = data['over'] ?? '';
  return say(`${field.text} over ${over}?`, `${field.text}が ${over} より多い？`);
}
