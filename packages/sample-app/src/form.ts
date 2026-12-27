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

import type { Asks, Field, Table } from './tables';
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
const CHOICE = 'choice';
export const PARTS: readonly StepKind[] = [
  part('text', say('Text', '文字')),
  { ...part('long', say('Long text', '長い文章'), 140), span: 2 },
  part('number', say('Number', '数')),
  part('date', say('Date', '日付')),
  part('time', say('Date and time', '日時')),
  part('yesNo', say('Yes or no', 'はい・いいえ'), 56),
  { ...part(CHOICE, say('Choice from the DB', 'DB から選ぶ')), data: { table: '' } },
  { ...part(BUTTON, say('Button', 'ボタン'), 60), data: { flow: '' } },
];

const ASKS: Readonly<Record<string, Asks>> = {
  text: 'text',
  long: 'long',
  number: 'number',
  date: 'date',
  time: 'time',
  yesNo: 'yesNo',
  [CHOICE]: 'row',
};
/** What a part asks for. A button asks for nothing. */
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
        first: asks === 'yesNo' ? 'false' : '',
      };
}
export const fieldsOn = ({ form }: Board): Field[] =>
  formOf(form).fields.flatMap((one) => fieldOf(one) ?? []);
const buttonsOn = ({ form }: Board): FormField[] =>
  formOf(form).fields.filter(({ kind }) => kind === BUTTON);
const partFor = ({ id, title, asks, isRequired, refers }: Field) => ({
  id,
  kind: asks === 'row' ? CHOICE : asks,
  text: title,
  data: {
    ...(isRequired && asks !== 'yesNo' && { required: 'true' }),
    ...(refers !== undefined && { table: refers.table }),
  },
});
/** A board with those fields, and a button that begins the flow. With neither of them it is empty. */
export const boardFor = (fields: readonly Field[] = [], flow?: string): Diagram =>
  diagramFromForm(
    [
      ...fields.map(partFor),
      ...(fields.length === 0 && flow === undefined
        ? []
        : [{ id: 'go', kind: BUTTON, text: say('Go', '実行'), data: { flow: flow ?? '' } }]),
    ],
    { steps: PARTS, columns: 1 },
  );
/** Whether a button of the board begins that flow. */
export const begins = (board: Board, flow: string): boolean =>
  buttonsOn(board).some(({ data }) => data['flow'] === flow);
export const choosesFrom = (board: Board, table: string): boolean =>
  fieldsOn(board).some(({ refers }) => refers?.table === table);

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
      const isField = kind !== BUTTON;
      return [
        ...told(
          isField &&
            steps.findIndex((one) => one.kind !== BUTTON && one.text.trim() === text.trim()) < i,
          say(`“${text}” is there twice.`, `「${text}」が 2 つあります。名前を変えてください。`),
        ),
        ...told(
          kind === CHOICE && !tables.some((table) => table.id === data['table']),
          say(`Say which table “${text}” is from.`, `「${text}」で選ぶテーブルを決めてください。`),
        ),
        ...told(
          !isField && !Object.hasOwn(flows, data['flow'] ?? ''),
          say(
            `Say which flow “${text}” begins.`,
            `「${text}」を押したときに流すフローを選んでください。`,
          ),
        ),
      ];
    }),
});
