/** What happens when a button is pressed: who approves it, by what, and where it is kept. */
import {
  diagramFromWorkflow,
  type Diagram,
  type StepData,
  type StepKind,
  type StepState,
  type Workflow,
  type WorkflowRules,
  type WorkflowStep,
} from 'meguri/preact';

import type { Run } from './store';
import { askedOf, type Field, type Table } from './tables';
import { NO, say, YES } from './words';

/** A field of a board, as far as a flow has to know it. */
export type Asked = Pick<Field, 'title' | 'asks' | 'refers'>;

const size = { width: 180, height: 64 };
export const STEPS: readonly StepKind[] = [
  {
    name: 'request',
    title: say('Button pressed', 'ボタンが押された'),
    shape: 'terminator',
    look: { fill: '#dae8fc' },
  },
  { name: 'approval', title: say('Approval', '承認'), size, data: { approver: '' } },
  { name: 'condition', title: say('Condition', '条件'), size, data: { field: '', over: '0' } },
  { name: 'save', title: say('Save in the DB', 'DB に保存'), size, data: { table: '' } },
  { name: 'end', title: say('Done', '完了'), shape: 'terminator', look: { fill: '#d5e8d4' } },
];

/** A drawing of the way. */
export const drawn = (way: Workflow | Parameters<typeof diagramFromWorkflow>[0]): Diagram =>
  diagramFromWorkflow(way, { steps: STEPS, direction: 'down' });
/** The beginning of a new one. Without somebody who approves it is saved at once. */
export const flowFrom = (table = '', approver?: string): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      ...(approver === undefined ? [] : [{ id: 'approve', kind: 'approval', data: { approver } }]),
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      ...(approver === undefined
        ? [{ id: 'line-1', from: 'start', to: 'save' }]
        : [
            { id: 'line-1', from: 'start', to: 'approve' },
            { id: 'line-3', from: 'approve', to: 'save' },
          ]),
      { id: 'line-2', from: 'save', to: 'done' },
    ],
  });

/** What a condition can ask about. */
export const numbersIn = (asked: readonly Asked[]): string[] => [
  ...new Set(asked.filter(({ asks }) => asks === 'number').map(({ title }) => title)),
];
/** The columns that have to be filled in, and that no field has the name of. */
const leftOut = (table: Table, asked: readonly Asked[]): string[] =>
  askedOf(table)
    .filter(({ isRequired, first }) => isRequired && first === '')
    .map(({ title }) => title)
    .filter((title) => !asked.some((field) => field.title.trim() === title.trim()));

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

/** `asked` are the fields of the boards that begin it: without any, nobody can say yet what they are. */
export const rulesOfFlow = (asked: readonly Asked[], tables: readonly Table[]): WorkflowRules => ({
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
        const table = tables.find((one) => one.id === data['table']);
        const missing = table === undefined || asked.length === 0 ? [] : leftOut(table, asked);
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
            isCondition &&
              ((data['field'] ?? '') === '' ||
                (asked.length > 0 && !numbersIn(asked).includes(data['field'] ?? ''))),
            say(
              'Choose a number that is on the board.',
              'ボードにある、数の項目を選んでください。',
            ),
          ),
          told(
            kind === 'save' && table === undefined,
            say('Choose the table to save in.', '保存先のテーブルを選んでください。'),
          ),
          told(
            missing.length > 0,
            say(
              `The board has no field for: ${missing.join(', ')}`,
              `保存先の「${missing.join('」「')}」に入れる項目が、ボードにありません。`,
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
const STUCK: StepState = { ...RETURNED, says: say('Could not be saved', '保存できていない') };

type Way = Pick<Run, 'way' | 'said'>;
/** From the beginning along the lines, until `stops` says how it stands at a step. */
function followed(
  { way: { steps, lines }, said }: Way,
  stops: (step: WorkflowStep) => StepState | undefined,
) {
  const states: Record<string, StepState> = {};
  const passed: WorkflowStep[] = [];
  let now = steps.find(({ kind }) => kind === 'request');
  // oxlint-disable-next-line no-restricted-syntax -- 線を 1 本ずつたどり、承認待ちなどで止まる
  while (now !== undefined && !Object.hasOwn(states, now.id)) {
    const { id, kind, data } = now;
    const state = stops(now);
    states[id] = state ?? DONE;
    if (state !== undefined) return { states, passed, at: now };
    passed.push(now);
    const number = said.find(({ title }) => title === data['field'])?.value;
    const answer = Number(number) > Number(data['over']) ? YES : NO;
    const line = lines.find(
      ({ from, text }) => from === id && (kind !== 'condition' || text === answer),
    );
    now = steps.find((step) => step.id === line?.to);
  }
  return { states, passed, at: undefined };
}
export type Progress = {
  readonly states: Readonly<Record<string, StepState>>;
  /** Where it stands: at an approval, or where it could not be kept. Nothing when it was sent back, or is done. */
  readonly at: WorkflowStep | undefined;
};
/** How far it is, by the flow that it began with. */
export function progressOf(run: Run): Progress {
  const { way, approvals, saved, isReturned } = run;
  if (isReturned) {
    const first = way.steps.find(({ kind }) => kind === 'request');
    return { states: first === undefined ? {} : { [first.id]: RETURNED }, at: undefined };
  }
  let left = approvals;
  return followed(run, ({ id, kind }) => {
    if (kind === 'save') return saved.includes(id) ? undefined : STUCK;
    if (kind !== 'approval') return undefined;
    left -= 1;
    return left < 0 ? WAITING : undefined;
  });
}
/** Where it will still be kept, when everybody approves. */
export const savesOn = (run: Run): WorkflowStep[] =>
  followed(run, () => undefined).passed.filter(
    ({ id, kind }) => kind === 'save' && !run.saved.includes(id),
  );
/** Who has to approve now. */
export const waitsFor = (run: Run): string | undefined => {
  const { at } = progressOf(run);
  return at?.kind === 'approval' ? (at.data['approver'] ?? '') : undefined;
};
export const savesIn = ({ steps }: Workflow, table: string): boolean =>
  steps.some(({ kind, data }) => kind === 'save' && data['table'] === table);

/** What has to be filled in when it is begun without a board: the columns that it saves in, and the numbers of its conditions. */
export function neededIn({ steps }: Workflow, tables: readonly Table[]): Field[] {
  const columns = steps
    .filter(({ kind }) => kind === 'save')
    .flatMap(({ data }) => tables.filter(({ id }) => id === data['table']))
    .flatMap(askedOf);
  const numbers = steps.flatMap(({ id, kind, data }): Field[] =>
    kind !== 'condition' || (data['field'] ?? '') === ''
      ? []
      : [
          {
            id,
            title: data['field'] ?? '',
            asks: 'number',
            isWhole: false,
            isRequired: true,
            isUnique: false,
            isKey: false,
            isNumbered: false,
            refers: undefined,
            first: '',
          },
        ],
  );
  const all = [...columns, ...numbers];
  return all.filter(({ title }, i) => all.findIndex((one) => one.title === title) === i);
}

/** What stands on a step. */
export function saysOf(kind: string, data: StepData, tables: readonly Table[]): string | undefined {
  if (kind === 'approval')
    return data['approver'] === '' ? say('Nobody yet', '未定') : data['approver'];
  const none = say('Nothing chosen', '未設定');
  if (kind === 'save') return tables.find(({ id }) => id === data['table'])?.title ?? none;
  if (kind !== 'condition') return undefined;
  const { field = '', over = '' } = data;
  return field === '' ? none : say(`${field} over ${over}?`, `${field}が ${over} より多い？`);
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
