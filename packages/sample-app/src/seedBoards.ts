/** The boards of the first start. */
import { readDiagram, writeDiagram } from 'meguri/preact';

import { boardOf, BOARDS, BUTTON, COLUMNS, ORG_CHART, partsOf, PEOPLE, RUNS } from './form';
import { noteOf } from './seedTables';
import { ME, type Table } from './tables';
import { say } from './words';

type Part = Parameters<typeof boardOf>[0][number];
const boardWith = (parts: readonly Part[]): string => writeDiagram(boardOf(parts, 2));
const required = { required: 'true' };
const button = (text: string, flow: string, id = 'go'): Part => ({
  id,
  kind: BUTTON,
  text,
  data: { flow },
});
const partsOfExpenses = (members: string, categories: string): Part[] => [
  { id: 'title', kind: 'text', text: noteOf('COLUMN expenses.title'), span: 2, data: required },
  {
    id: 'member',
    kind: 'choice',
    text: noteOf('COLUMN expenses.member_id'),
    data: { ...required, table: members },
  },
  {
    id: 'category',
    kind: 'choice',
    text: noteOf('COLUMN expenses.category_id'),
    data: { ...required, table: categories },
  },
  { id: 'amount', kind: 'number', text: noteOf('COLUMN expenses.amount'), data: required },
  { id: 'day', kind: 'date', text: noteOf('COLUMN expenses.spent_on'), data: required },
  { id: 'receipt', kind: 'yesNo', text: noteOf('COLUMN expenses.has_receipt'), span: 2 },
  { id: 'note', kind: 'long', text: noteOf('COLUMN expenses.note'), span: 2 },
  button(say('Claim it', '申請する'), 'approvals'),
];
/** Two buttons, each with a flow of its own. */
export const boardOfExpenses = (members: string, categories: string): string =>
  boardWith([
    ...partsOfExpenses(members, categories),
    button(say('Claim it urgently', '急ぎで申請する'), 'urgent', 'urgent'),
  ]);
/** The one with only the first button, as long as nobody has changed it, gets the other one. */
export async function withUrgent(form: string): Promise<string> {
  const fields = partsOf(await readDiagram(form));
  const [members = '', categories = ''] = ['member', 'category'].map(
    (part) => fields.find(({ id }) => id === part)?.data['table'],
  );
  const before = partsOf(await readDiagram(boardWith(partsOfExpenses(members, categories))));
  const saidIn = (all: typeof fields): string =>
    JSON.stringify(all.map(({ id, kind, text, data, span }) => [id, kind, text, data, span]));
  return saidIn(fields) === saidIn(before) ? boardOfExpenses(members, categories) : form;
}
export const boardOfMembers = (): string =>
  boardWith([
    { id: 'name', kind: 'text', text: noteOf('COLUMN members.name'), data: required },
    { id: 'section', kind: 'text', text: noteOf('COLUMN members.section') },
    button(say('Add', '登録する'), 'joining'),
  ]);

/** The organization stands on a board like any other: it can be changed, copied and deleted, and the people stay. */
export const PEOPLE_NAME = say('Organization', '組織');
const CHART: Part = { id: 'chart', kind: ORG_CHART, text: say('Chart', '組織図'), span: 2 };
export const boardOfPeople = (): string =>
  boardWith([CHART, { id: 'people', kind: PEOPLE, text: PEOPLE_NAME, span: 2 }]);

/** What can be sent from here. */
const FORMS: Part = { id: 'forms', kind: BOARDS, text: say('Forms', '申請書'), span: 2 };
/** The board with one more part at its beginning, if it has none of that kind yet. */
const withFirst = async (form: string, first: Part): Promise<string> => {
  const fields = partsOf(await readDiagram(form));
  return fields.some(({ kind }) => kind === first.kind)
    ? form
    : writeDiagram(boardOf([{ ...first, span: COLUMNS }, ...fields]));
};
export const withForms = (form: string): Promise<string> => withFirst(form, FORMS);
export const withChart = (form: string): Promise<string> => withFirst(form, CHART);

/** What is different for each one who looks at it. The last part is only for one of them. */
export const boardForYou = ({ id, fields }: Table): string => {
  const [member, category, amount] = fields.slice(2);
  return boardWith([
    FORMS,
    {
      id: 'waiting',
      kind: RUNS,
      text: say('Waits for you', '自分の判定待ち'),
      data: { whose: 'waiting' },
      span: 2,
    },
    {
      id: 'mine',
      kind: RUNS,
      text: say('Sent by you', '自分が送信したもの'),
      data: { whose: 'mine' },
      span: 2,
    },
    {
      id: 'own',
      kind: 'rows',
      text: say('Your expenses', '自分の経費'),
      data: { table: id, where: member?.id ?? '', is: ME, opens: 'claims' },
      span: 2,
    },
    {
      id: 'all',
      kind: 'chart',
      text: say('Expenses of all, for the director', '全員の経費（部長だけに見える）'),
      data: {
        table: id,
        way: 'sum',
        of: amount?.id ?? '',
        by: category?.id ?? '',
        as: 'bar',
        for: say('Director', '部長'),
      },
      span: 2,
    },
  ]);
};
