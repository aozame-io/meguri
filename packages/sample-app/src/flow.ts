/** The way of what is filled in: who approves it, and by what. */
import {
  diagramFromWorkflow,
  type Diagram,
  type StepData,
  type StepKind,
  type StepState,
  type Workflow,
  type WorkflowRules,
} from 'meguri/preact';

import type { Draft } from './store';
import type { Field, Table } from './tables';
import { NO, say, YES } from './words';

const size = { width: 180, height: 64 };
export const STEPS: readonly StepKind[] = [
  {
    name: 'request',
    title: say('Filled in', '入力'),
    shape: 'terminator',
    look: { fill: '#dae8fc' },
  },
  { name: 'approval', title: say('Approval', '承認'), size, data: { approver: '' } },
  { name: 'condition', title: say('Condition', '条件'), size, data: { field: '', over: '0' } },
  { name: 'end', title: say('Done', '完了'), shape: 'terminator', look: { fill: '#d5e8d4' } },
];

/** A drawing of the way. */
export const drawn = (way: Workflow | Parameters<typeof diagramFromWorkflow>[0]): Diagram =>
  diagramFromWorkflow(way, { steps: STEPS, direction: 'down' });
/** The flow of what has none, and the beginning of a new one: nobody has to approve. */
export const flowFrom = (): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'done', kind: 'end' },
    ],
    lines: [{ id: 'line-1', from: 'start', to: 'done' }],
  });

/** The numbers of a table that somebody fills in. */
export const numbersIn = ({ fields }: Table): Field[] =>
  fields.filter(({ asks, isNumbered }) => asks === 'number' && !isNumbered);

/** The steps from which the way leads back to themselves. */
function loopsIn({ steps, lines }: Workflow): string[] {
  const after = (id: string): string[] =>
    lines.flatMap(({ from, to }) => (from === id && to !== undefined ? [to] : []));
  const reached = (ids: readonly string[], known: ReadonlySet<string>): ReadonlySet<string> => {
    const next = ids.flatMap(after).filter((id) => !known.has(id));
    return next.length === 0 ? known : reached(next, new Set([...known, ...next]));
  };
  return steps.map(({ id }) => id).filter((id) => reached([id], new Set()).has(id));
}

/** `numbers` are those that a condition can ask about. */
export const rulesOfFlow = (numbers: readonly Field[]): WorkflowRules => ({
  steps: STEPS,
  joins: (from, to) => from.kind !== 'end' && to.kind !== 'request',
  check(workflow) {
    const { steps, lines } = workflow;
    const [loop] = loopsIn(workflow);
    return [
      ...STEPS.filter(({ name }) => name === 'request' || name === 'end')
        .filter(({ name }) => !steps.some(({ kind }) => kind === name))
        .map(({ title }) => ({
          text: say(`The flow has no “${title}”.`, `「${title}」の手順がありません。`),
        })),
      ...steps
        .filter(({ kind }, i) => kind === 'request' && steps.findIndex((s) => s.kind === kind) < i)
        .map(({ id }) => ({
          on: id,
          text: say('The flow begins at one place only.', '始まりは 1 つだけにしてください。'),
        })),
      ...(loop === undefined
        ? []
        : [
            {
              on: loop,
              text: say(
                'This leads back to itself. What is not right is sent back from its card.',
                'ここへ戻る線があります。差し戻しはカードからできるので、線は要りません。',
              ),
            },
          ]),
      ...steps.flatMap(({ id, kind, data }) => {
        const next = lines.filter(({ from, to }) => from === id && to !== undefined);
        const told = (is: boolean, text: string): { on: string; text: string }[] =>
          is ? [{ on: id, text }] : [];
        const isCondition = kind === 'condition';
        const answers = new Set(next.map(({ text }) => text));
        return [
          told(
            kind !== 'end' && next.length === 0,
            say('Nothing comes after this step.', 'この手順の次がありません。'),
          ),
          told(
            !isCondition && next.length > 1,
            say('Only one step can come next.', '次の手順は 1 つだけにしてください。'),
          ),
          told(
            kind === 'approval' && (data['approver'] ?? '').trim() === '',
            say('Say who approves here.', 'だれが承認するかを書いてください。'),
          ),
          told(
            isCondition && !numbers.some((field) => field.id === data['field']),
            say(
              'Choose a number of the table that is filled in.',
              '入力先のテーブルにある、数の項目を選んでください。',
            ),
          ),
          told(
            isCondition && !(next.length === 2 && answers.has(YES) && answers.has(NO)),
            say(
              'This needs a line with Yes and one with No.',
              '「はい」の線と「いいえ」の線が 1 本ずつ要ります。',
            ),
          ),
        ].flat();
      }),
    ];
  },
});

const DONE: StepState = { fill: '#d5e8d4', stroke: '#2d7600', says: say('Done', '済み') };
const WAITING: StepState = {
  fill: '#fff2cc',
  stroke: '#9a6700',
  strokeWidth: 3,
  says: say('Waiting', '承認待ち'),
};
const RETURNED: StepState = {
  fill: '#f8cecc',
  stroke: '#b0201a',
  strokeWidth: 3,
  says: say('Sent back', '差し戻し'),
};
export type Progress = {
  readonly states: Record<string, StepState>;
  /** Who has to approve now. Nothing when it was sent back, or is done. */
  readonly waitsFor: string | undefined;
};
/** How far it is, by the flow that it was sent with. */
export function progressOf({ way, values, approvals, isReturned }: Draft): Progress {
  const { steps, lines } = way;
  const states: Record<string, StepState> = {};
  let left = approvals;
  let now = steps.find(({ kind }) => kind === 'request');
  if (isReturned)
    return { states: now === undefined ? {} : { [now.id]: RETURNED }, waitsFor: undefined };
  // oxlint-disable-next-line no-restricted-syntax -- 線を 1 本ずつたどり、承認待ちで止まる
  while (now !== undefined && !Object.hasOwn(states, now.id)) {
    const { id, kind, data } = now;
    if (kind === 'approval' && left === 0) {
      states[id] = WAITING;
      return { states, waitsFor: data['approver'] ?? '' };
    }
    if (kind === 'approval') left -= 1;
    states[id] = DONE;
    const answer = Number(values[data['field'] ?? '']) > Number(data['over']) ? YES : NO;
    const line = lines.find(
      ({ from, text }) => from === id && (kind !== 'condition' || text === answer),
    );
    now = steps.find((step) => step.id === line?.to);
  }
  return { states, waitsFor: undefined };
}

/** What stands on a step. */
export function saysOf(
  numbers: readonly Field[],
  kind: string,
  data: StepData,
): string | undefined {
  if (kind === 'approval')
    return data['approver'] === '' ? say('Nobody yet', '未定') : data['approver'];
  if (kind !== 'condition') return undefined;
  const field = numbers.find(({ id }) => id === data['field']);
  if (field === undefined) return say('Nothing chosen', '未設定');
  const over = data['over'] ?? '';
  return say(`${field.title} over ${over}?`, `${field.title}が ${over} より多い？`);
}
/** Who approves, in the order of the drawing from the top. */
export const approversIn = ({ steps }: Workflow): string[] => [
  ...new Set(
    steps
      .filter(({ kind }) => kind === 'approval')
      .toSorted((a, b) => a.box.y - b.box.y)
      .map(({ data }) => data['approver'] ?? ''),
  ),
];
