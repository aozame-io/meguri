/** What happens when a button is pressed: what is kept in the DB, and what that goes by. */
import {
  diagramFromWorkflow,
  type Diagram,
  type StepData,
  type StepKind,
  type Workflow,
  type WorkflowStep,
} from 'meguri/preact';

import { FIELD, saidOf, setsIn, type Said } from './sets';
import { askedOf, type Field, type Library, type Table } from './tables';
import { marksOf, reachedFrom, WAIT } from './waits';
import { NO, say, YES } from './words';

/** A field of a board, as far as a flow has to know it. */
export type Asked = Pick<Field, 'title' | 'asks' | 'refers'>;

/** What is written there can take two lines. */
const size = { width: 180, height: 80 };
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
  {
    name: WAIT,
    title: say('Wait for a button', 'ボタンを待つ'),
    size,
    look: { fill: '#fff2cc' },
    data: { table: '' },
  },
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
export const writes = ({ kind }: Pick<WorkflowStep, 'kind'>): boolean =>
  kind === 'save' || kind === 'update' || kind === WAIT;
/** The tables that a flow changes a row of. */
const changedBy = ({ steps }: Workflow, tables: readonly Table[]): Table[] =>
  tables.filter(({ id }) =>
    steps.some((step) => writes(step) && step.kind !== 'save' && step.data['table'] === id),
  );

/** All that a flow can go by: what is asked on its boards, and what is in the row that it is about. */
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
/** The columns that a step writes in, and what comes behind it until somebody has to press a button. */
export const setBy = (way: Workflow, step: WorkflowStep): ReadonlySet<string> =>
  new Set(
    [step, ...reachedFrom(way, step.id)]
      .filter((one) => writes(one) && one.data['table'] === step.data['table'])
      .flatMap(({ data }) => Object.keys(setsIn(data))),
  );

/** The steps that are taken along the lines, from the beginning or a step that waits, until the end or the next one that waits. */
export function pathOf(
  { steps, lines }: Workflow,
  said: readonly Said[],
  { from: at, answer: button }: { from?: WorkflowStep | undefined; answer?: string } = {},
): WorkflowStep[] {
  const first = at ?? steps.find(({ kind }) => kind === 'request');
  const answerTo = ({ data }: WorkflowStep): string => {
    const found = saidOf(said, data['field'] ?? '');
    const holds = isOver(data)
      ? Number(found?.value) > Number(data['over'])
      : found?.text === (data['is'] ?? '');
    return holds ? YES : NO;
  };
  const nextOf = ({ id }: WorkflowStep, answer?: string): WorkflowStep | undefined => {
    const line = lines.find((one) => one.from === id && (answer ?? one.text) === one.text);
    return steps.find((one) => one.id === line?.to);
  };
  const from = (
    step: WorkflowStep | undefined,
    passed: readonly WorkflowStep[],
  ): readonly WorkflowStep[] => {
    if (step === undefined || passed.includes(step)) return passed;
    if (step.kind === WAIT) return [...passed, step];
    const answer = step.kind === 'condition' ? answerTo(step) : undefined;
    return from(nextOf(step, answer), [...passed, step]);
  };
  return first === undefined
    ? []
    : [...from(nextOf(first, button === '' ? undefined : button), [])];
}
export const savesIn = ({ steps }: Workflow, table: string): boolean =>
  steps.some((step) => writes(step) && step.data['table'] === table);

/** What has to be filled in when it is begun without a board: the columns that it saves in, and the numbers of its conditions. */
export function neededIn(way: Workflow, tables: readonly Table[]): Field[] {
  const begin = way.steps.find(({ kind }) => kind === 'request');
  // What comes after another button goes by the row that is there then
  const steps = begin === undefined ? [] : reachedFrom(way, begin.id);
  const columns = steps
    .filter(({ kind }) => kind === 'save')
    .flatMap((step) => {
      const sets = setsIn(step.data);
      const later = setBy(way, step);
      return tables
        .filter(({ id }) => id === step.data['table'])
        .flatMap(askedOf)
        .filter(({ id }) => sets[id]?.startsWith(FIELD) ?? !later.has(id));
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
export function saysOf(
  kind: string,
  data: StepData,
  { sources: tables, says }: Pick<Library, 'sources' | 'says'>,
): string | undefined {
  const none = say('Nothing chosen', '未設定');
  if (writes({ kind })) {
    const table = tables.find(({ id }) => id === data['table']);
    if (table === undefined) return none;
    const told = (column: string, value: string): string => {
      const field = table.fields.find(({ id }) => id === column);
      return field === undefined || value === '' ? value : says(field, value);
    };
    if (kind === WAIT)
      return (
        marksOf(data)
          .map(([column, value]) => told(column, value))
          .filter((value) => value !== '')
          .join(say(', ', '・')) || none
      );
    const sets = setsIn(data);
    const first = table.fields.find(
      ({ id }) => sets[id] !== undefined && !sets[id].startsWith('@'),
    );
    return first === undefined
      ? table.title
      : `${table.title}：${first.title}→${told(first.id, sets[first.id] ?? '')}`;
  }
  if (kind !== 'condition') return undefined;
  const { field = '', over = '', is = '' } = data;
  if (field !== '' && !isOver(data)) return say(`${field}: ${is}?`, `${field}が「${is}」？`);
  return field === '' ? none : say(`${field} over ${over}?`, `${field}が ${over} より多い？`);
}
