/** What happens when a button is pressed: what is kept in the DB, and what that goes by. */
import {
  diagramFromWorkflow,
  type Diagram,
  type StepData,
  type StepKind,
  type Workflow,
  type WorkflowRules,
  type WorkflowStep,
} from 'meguri/preact';

import { FIELD, saidOf, setsIn, type Said } from './sets';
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
  { name: 'condition', title: say('Condition', '条件'), size, data: { field: '', over: '0' } },
  { name: 'save', title: say('Add to the DB', 'DB に追加'), size, data: { table: '' } },
  { name: 'update', title: say('Change in the DB', 'DB を更新'), size, data: { table: '' } },
  { name: 'end', title: say('Done', '完了'), shape: 'terminator', look: { fill: '#d5e8d4' } },
];

/** A drawing of the way. */
export const drawn = (way: Workflow | Parameters<typeof diagramFromWorkflow>[0]): Diagram =>
  diagramFromWorkflow(way, { steps: STEPS, direction: 'down' });
/** The beginning of a new one. */
export const flowFrom = (table = ''): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'save' },
      { id: 'line-2', from: 'save', to: 'done' },
    ],
  });
const writes = ({ kind }: Pick<WorkflowStep, 'kind'>): boolean =>
  kind === 'save' || kind === 'update';
/** The tables that a flow changes a row of, which has to be open on the board where it begins. */
export const changedBy = ({ steps }: Workflow, tables: readonly Table[]): Table[] =>
  tables.filter(({ id }) =>
    steps.some(({ kind, data }) => kind === 'update' && data['table'] === id),
  );

/** All that a flow can go by: what is asked on its boards, and what is in the row that is open there. */
export const knownIn = (
  way: Workflow,
  asked: readonly Asked[],
  tables: readonly Table[],
): Asked[] => {
  const all = [...asked, ...changedBy(way, tables).flatMap(({ fields }) => fields)];
  return all.filter(({ title }, i) => all.findIndex((one) => one.title === title) === i);
};
/** Whether a condition is about a number. The other kind asks whether something has one value. */
export const isOver = (data: StepData): boolean => data['how'] !== 'is';

/** The numbers, for a condition that asks for more than one. */
export const numbersIn = (asked: readonly Asked[]): string[] => [
  ...new Set(asked.filter(({ asks }) => asks === 'number').map(({ title }) => title)),
];
/** The columns that have to be filled in, and that no field has the name of. */
const leftOut = (table: Table, asked: readonly Asked[], data: StepData): string[] =>
  askedOf(table)
    .filter(
      ({ id, isRequired, first }) => isRequired && first === '' && setsIn(data)[id] === undefined,
    )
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
    const known = knownIn(workflow, asked, tables);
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
                'This leads back to itself, and would never end.',
                'ここへ戻る線があります。このままだと終わらないので、線を消してください。',
              ),
            },
          ]),
      ...steps.flatMap(({ id, kind, data }) => {
        const next = lines.filter(({ from, to }) => from === id && to !== undefined);
        const told = (is: boolean, text: string): { on: string; text: string }[] =>
          is ? [{ on: id, text }] : [];
        const isCondition = kind === 'condition';
        const table = tables.find((one) => one.id === data['table']);
        const missing =
          table === undefined || known.length === 0 || kind !== 'save'
            ? []
            : leftOut(table, known, data);
        const { field = '' } = data;
        const choices = isOver(data) ? numbersIn(known) : known.map(({ title }) => title);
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
            isCondition && (field === '' || (known.length > 0 && !choices.includes(field))),
            isOver(data)
              ? say(
                  'Choose a number that is on the board.',
                  'ボードにある、数の項目を選んでください。',
                )
              : say('Choose what this goes by.', '条件に使う項目を選んでください。'),
          ),
          told(
            writes({ kind }) && table === undefined,
            say('Choose the table to write in.', '書き込むテーブルを選んでください。'),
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

/** The steps that are taken, from the beginning along the lines. */
export function pathOf({ steps, lines }: Workflow, said: readonly Said[]): WorkflowStep[] {
  const answerTo = ({ data }: WorkflowStep): string => {
    const found = saidOf(said, data['field'] ?? '');
    const holds = isOver(data)
      ? Number(found?.value) > Number(data['over'])
      : found?.text === (data['is'] ?? '');
    return holds ? YES : NO;
  };
  const from = (
    step: WorkflowStep | undefined,
    passed: readonly WorkflowStep[],
  ): readonly WorkflowStep[] => {
    if (step === undefined || passed.includes(step)) return passed;
    const answer = step.kind === 'condition' ? answerTo(step) : undefined;
    const line = lines.find((one) => one.from === step.id && (answer ?? one.text) === one.text);
    return from(
      steps.find(({ id }) => id === line?.to),
      [...passed, step],
    );
  };
  return [
    ...from(
      steps.find(({ kind }) => kind === 'request'),
      [],
    ),
  ];
}
export const savesIn = ({ steps }: Workflow, table: string): boolean =>
  steps.some((step) => writes(step) && step.data['table'] === table);

/** What has to be filled in when it is begun without a board: the columns that it saves in, and the numbers of its conditions. */
export function neededIn({ steps }: Workflow, tables: readonly Table[]): Field[] {
  const columns = steps
    .filter(({ kind }) => kind === 'save')
    .flatMap(({ data }) => {
      const sets = setsIn(data);
      return tables
        .filter(({ id }) => id === data['table'])
        .flatMap(askedOf)
        .filter(({ id }) => sets[id] === undefined || sets[id].startsWith(FIELD));
    });
  const numbers = steps.flatMap(({ id, kind, data }): Field[] =>
    kind !== 'condition' || (data['field'] ?? '') === ''
      ? []
      : [
          {
            id,
            title: data['field'] ?? '',
            asks: isOver(data) ? 'number' : 'text',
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
  const none = say('Nothing chosen', '未設定');
  if (writes({ kind })) {
    const table = tables.find(({ id }) => id === data['table']);
    if (table === undefined) return none;
    const sets = setsIn(data);
    const first = table.fields.find(
      ({ id }) => sets[id] !== undefined && !sets[id].startsWith('@'),
    );
    return first === undefined
      ? table.title
      : `${table.title}：${first.title}→${sets[first.id] ?? ''}`;
  }
  if (kind !== 'condition') return undefined;
  const { field = '', over = '', is = '' } = data;
  if (field !== '' && !isOver(data)) return say(`${field}: ${is}?`, `${field}が「${is}」？`);
  return field === '' ? none : say(`${field} over ${over}?`, `${field}が ${over} より多い？`);
}
