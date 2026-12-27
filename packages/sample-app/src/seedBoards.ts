/** The boards of the first start. */
import { diagramFromForm, writeDiagram } from 'meguri/preact';

import { BUTTON, PARTS, PEOPLE, RUNS } from './form';
import { noteOf } from './seedTables';
import { ME, type Table } from './tables';
import { say } from './words';

type Part = Parameters<typeof diagramFromForm>[0][number];
const boardWith = (parts: readonly Part[]): string =>
  writeDiagram(diagramFromForm(parts, { steps: PARTS, columns: 2 }));
const required = { required: 'true' };
const button = (text: string, flow: string): Part => ({
  id: 'go',
  kind: BUTTON,
  text,
  data: { flow },
});
export const boardOfExpenses = (members: string, categories: string): string =>
  boardWith([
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
  ]);
export const boardOfMembers = (): string =>
  boardWith([
    { id: 'name', kind: 'text', text: noteOf('COLUMN members.name'), data: required },
    { id: 'section', kind: 'text', text: noteOf('COLUMN members.section') },
    button(say('Add', '登録する'), 'joining'),
  ]);

/** The organization stands on a board like any other: it can be changed, copied and deleted, and the people stay. */
export const PEOPLE_NAME = say('Organization', '組織');
export const boardOfPeople = (): string =>
  boardWith([{ id: 'people', kind: PEOPLE, text: PEOPLE_NAME, span: 2 }]);

/** What is different for each one who looks at it. The last part is only for one of them. */
export const boardForYou = ({ id, fields }: Table): string => {
  const [member, category, amount] = fields.slice(2);
  return boardWith([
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
