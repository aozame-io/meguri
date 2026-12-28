/** What a board is made of: fields, and buttons that begin a flow. */
import {
  diagramFromForm,
  formOf,
  type Diagram,
  type FormField,
  type StepKind,
  type WorkflowRules,
  type WorkflowStep,
} from 'meguri/preact';

import type { Row } from './store';
import { askedBy, groupsOf, numbersOf } from './summary';
import { valueOf, type Asks, type Field, type Table } from './tables';
import type { Board, Flow } from './useKept';
import { say } from './words';

const look = { stroke: '#c5ccd6' };
const part = (name: string, title: string, height = 84): StepKind => ({
  name,
  title,
  // The board gives it its width
  size: { width: 260, height },
  look,
});
export const BUTTON = 'button';
export const RUNS = 'runs';
export const PEOPLE = 'people';
export const BOARDS = 'boards';
export const ORG_CHART = 'orgChart';
const CHOICE = 'choice';
export const PARTS: readonly StepKind[] = [
  part('text', say('Text', '文字')),
  { ...part('long', say('Long text', '長い文章'), 140), span: 2 },
  part('number', say('Number', '数')),
  part('date', say('Date', '日付')),
  part('time', say('Date and time', '日時')),
  part('yesNo', say('Yes or no', 'はい・いいえ'), 56),
  { ...part(CHOICE, say('Choice from the DB', 'DB から選ぶ')), data: { table: '' } },
  {
    ...part('name', say('Choice from the organization', '組織から選ぶ')),
    data: { group: 'member' },
  },
  { ...part(BUTTON, say('Button', 'ボタン'), 60), data: { flow: '' } },
  { ...part('stat', say('Number from the DB', '集計の数字'), 110), data: { table: '' } },
  { ...part('chart', say('Chart', 'グラフ'), 310), data: { table: '', as: 'column' } },
  { ...part('rows', say('Table', '表'), 300), data: { table: '' }, span: 2 },
  { ...part(RUNS, say('Progress of flows', 'フローの進み具合'), 240), span: 2 },
  { ...part(BOARDS, say('List of boards', 'ボードの一覧'), 130), span: 2 },
  { ...part(ORG_CHART, say('Organization chart', '組織図'), 300), span: 2 },
  { ...part(PEOPLE, say('Organization', '組織'), 380), span: 2 },
];

const COUNTED = new Set(['stat', 'chart', 'rows']);
const SHOWN = new Set([...COUNTED, RUNS, BOARDS, ORG_CHART, PEOPLE]);
/** Whether it is about a table. */
export const isFromTable = ({ kind }: Pick<WorkflowStep, 'kind'>): boolean => COUNTED.has(kind);
/** Whether a part shows what the app has, instead of asking for something. */
export const isShown = ({ kind }: Pick<WorkflowStep, 'kind'>): boolean => SHOWN.has(kind);

const ASKS: Readonly<Record<string, Asks>> = {
  text: 'text',
  long: 'long',
  number: 'number',
  date: 'date',
  time: 'time',
  yesNo: 'yesNo',
  [CHOICE]: 'row',
  name: 'name',
};
/** What a part asks for. A button asks for nothing, nor does what is only shown. */
export function fieldOf({ id, kind, text, data }: WorkflowStep): Field | undefined {
  const asks = ASKS[kind];
  return asks === undefined
    ? undefined
    : {
        id,
        title: text,
        asks,
        isWhole: false,
        isRequired: data['required'] === 'true',
        isUnique: false,
        isKey: false,
        isNumbered: false,
        refers: asks === 'row' ? { table: data['table'] ?? '', field: '' } : undefined,
        ...(asks === 'name' && { group: data['group'] ?? '' }),
        first: asks === 'yesNo' ? 'false' : '',
      };
}
export const fieldsOn = ({ form }: Board): Field[] =>
  formOf(form).fields.flatMap((one) => fieldOf(one) ?? []);
const buttonsOn = ({ form }: Board): FormField[] =>
  formOf(form).fields.filter(({ kind }) => kind === BUTTON);
const partFor = ({ id, title, asks, isRequired, refers, group }: Field) => ({
  id,
  kind: asks === 'row' ? CHOICE : asks,
  text: title,
  data: {
    ...(isRequired && asks !== 'yesNo' && { required: 'true' }),
    ...(refers !== undefined && { table: refers.table }),
    ...(group !== undefined && { group }),
  },
});
/** A board with those fields, and a button that begins the flow. With neither of them it is empty, and with null for the flow it only shows. */
export const boardFor = (fields: readonly Field[] = [], flow?: string | null): Diagram =>
  diagramFromForm(
    [
      ...fields.map(partFor),
      ...(flow === null || (fields.length === 0 && flow === undefined)
        ? []
        : [{ id: 'go', kind: BUTTON, text: say('Go', '実行'), data: { flow: flow ?? '' } }]),
    ],
    { steps: PARTS, columns: 1 },
  );
/** Whether a button of the board begins that flow. */
export const begins = (board: Board, flow: string): boolean =>
  buttonsOn(board).some(({ data }) => data['flow'] === flow);
/** Whether something on the board is from that table. */
export const choosesFrom = ({ form }: Board, table: string): boolean =>
  formOf(form).fields.some(({ data }) => data['table'] === table);

const per = (title: string): string => say(`By ${title}`, `${title}ごと`);
/** What there is to see in a table: how many, how much, by whom or what, and by month. A row opens on that board. */
export function dashboardFor(table: Table, rows: readonly Row[] = [], opens?: string): Diagram {
  const [number] = numbersOf(table);
  const data = {
    table: table.id,
    ...(number !== undefined && { way: 'sum', of: number.id }),
  };
  const groups = groupsOf(table);
  const group = ['row', 'yesNo', 'text'].flatMap((asks) =>
    groups.filter(
      (field) =>
        field.asks === asks &&
        // A name that is only there once puts nothing together
        (asks !== 'text' || new Set(rows.map((row) => valueOf(row, field))).size < rows.length),
    ),
  )[0];
  const day = groups.find(({ asks }) => asks === 'date' || asks === 'time');
  return diagramFromForm(
    [
      {
        id: 'count',
        kind: 'stat',
        text: say('How many', '件数'),
        data: { table: table.id },
        span: number === undefined ? 2 : 1,
      },
      ...(number === undefined ? [] : [{ id: 'sum', kind: 'stat', text: number.title, data }]),
      ...[group, day].flatMap((by, i, all) =>
        by === undefined
          ? []
          : [
              {
                id: `by-${i}`,
                kind: 'chart',
                text: per(i === 0 ? by.title : say('month', '月')),
                data: { ...data, by: by.id, as: i === 0 ? 'bar' : 'line' },
                span: all.includes(undefined) ? 2 : 1,
              },
            ],
      ),
      {
        id: 'rows',
        kind: 'rows',
        text: table.title,
        data: { table: table.id, ...(opens !== undefined && { opens }) },
        span: 2,
      },
    ],
    { steps: PARTS, columns: 2 },
  );
}

/** The parts can stand anywhere, but have to be complete. */
export const rulesOfBoard = (
  tables: readonly Table[],
  flows: Readonly<Record<string, Flow>>,
): WorkflowRules => ({
  steps: PARTS,
  // Nothing on a board is joined by lines
  joins: () => false,
  check: ({ steps }) =>
    steps.flatMap(({ id, kind, text, data }, i) => {
      const told = (is: boolean, says: string): { on: string; text: string }[] =>
        is ? [{ on: id, text: says }] : [];
      const isField = Object.hasOwn(ASKS, kind);
      const { table, way, of, by, where } = askedBy(data, tables);
      return [
        ...told(
          isField &&
            steps.findIndex(
              (one) => Object.hasOwn(ASKS, one.kind) && one.text.trim() === text.trim(),
            ) < i,
          say(`“${text}” is there twice.`, `「${text}」が 2 つあります。名前を変えてください。`),
        ),
        ...told(
          (kind === CHOICE || isFromTable({ kind })) && table === undefined,
          say(`Say which table “${text}” is from.`, `「${text}」で使うテーブルを選んでください。`),
        ),
        ...told(
          table !== undefined &&
            isFromTable({ kind }) &&
            kind !== 'rows' &&
            way !== 'count' &&
            of === undefined,
          say(`Say which number “${text}” counts.`, `「${text}」で数える項目を選んでください。`),
        ),
        ...told(
          table !== undefined && kind === 'chart' && by === undefined,
          say(`Say what “${text}” goes by.`, `「${text}」を何ごとに分けるか選んでください。`),
        ),
        ...told(
          table !== undefined && (data['where'] ?? '') !== '' && where === undefined,
          say(
            `What “${text}” picks its rows by is gone.`,
            `「${text}」を絞り込む項目がもうありません。選び直してください。`,
          ),
        ),
        ...told(
          kind === RUNS && (data['flow'] ?? '') !== '' && !Object.hasOwn(flows, data['flow'] ?? ''),
          say(
            `The flow that “${text}” shows is gone.`,
            `「${text}」で見せるフローがもうありません。選び直してください。`,
          ),
        ),
        ...told(
          kind === BUTTON && !Object.hasOwn(flows, data['flow'] ?? ''),
          say(
            `Say which flow “${text}” begins.`,
            `「${text}」を押したときに始めるフローを選んでください。`,
          ),
        ),
      ];
    }),
});
