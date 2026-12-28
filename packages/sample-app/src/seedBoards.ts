/** The boards of the first start. */
import { readDiagram, writeDiagram } from 'meguri/preact';

import { BOARDS, BY, SEEN, SENT, WHO } from './appTables';
import { boardOf, BUTTON, partsOf, TREE } from './form';
import { noteOf } from './seedTables';
import type { People } from './store';
import { ME, type Table } from './tables';
import { ALL } from './user';
import { say } from './words';

export type Part = Parameters<typeof boardOf>[0][number];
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

const idsOf = ({ fields }: Table): string[] => fields.map(({ id }) => id);
/** The columns of the two tables, in the order in which they are made. */
export function peopleIn(units: Table, members: Table): People {
  const [, unit = '', parent = ''] = idsOf(units);
  const [, name = '', home = '', title = ''] = idsOf(members);
  return {
    units: { table: units.id, name: unit, parent },
    members: { table: members.id, name, unit: home, title },
  };
}
/** The organization stands on a board like any other, made of parts like any others. */
export const PEOPLE_NAME = say('Organization', '組織');
export const chartOf = ({ units, members }: People): Part => ({
  id: 'chart',
  kind: TREE,
  text: say('Chart', '組織図'),
  data: { table: units.table, inside: members.unit },
  span: 2,
});
/** Both tables, to be changed there. Who may do so is a setting of each. */
export const listsOf = ({ units, members }: People, id = 'people'): Part[] => [
  {
    id,
    kind: 'rows',
    text: say('People', '社員'),
    data: { table: members.table, edits: ALL, sort: members.name },
    span: 2,
  },
  {
    id: `${id}-units`,
    kind: 'rows',
    text: say('Units', '部署'),
    data: { table: units.table, edits: ALL, sort: units.name },
    span: 2,
  },
];
export const boardOfPeople = (people: People): string =>
  boardWith([chartOf(people), ...listsOf(people)]);

/** The boards that who uses the app can send. */
export const FORMS: Part = {
  id: 'forms',
  kind: 'rows',
  text: say('Forms', '申請書'),
  data: { table: BOARDS, hides: SEEN[BOARDS], where: WHO, is: ME },
  span: 2,
};
/** What is different for each one who looks at it. The last part is only for one of them. */
export const boardForYou = ({ id, fields }: Table): string => {
  const [member, category, amount] = fields.slice(2);
  return boardWith([
    FORMS,
    {
      id: 'waiting',
      kind: 'rows',
      text: say('Waits for you', '自分の判定待ち'),
      data: { table: SENT, hides: SEEN[SENT], where: WHO, is: ME },
      span: 2,
    },
    {
      id: 'mine',
      kind: 'rows',
      text: say('Sent by you', '自分が送信したもの'),
      data: { table: SENT, hides: `${SEEN[SENT]} ${BY}`, where: BY, is: ME },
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
