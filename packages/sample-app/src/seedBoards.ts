/** The boards of the first start. */
import { readDiagram, writeDiagram } from 'meguri/preact';

import { STATES, type Columns } from './approvals';
import { BOARDS } from './appTables';
import { asideIn, boardOf, BUTTON, dashboardFor, partsOf, TREE } from './form';
import { noteOf } from './seedTables';
import type { People } from './store';
import { ME, type Table } from './tables';
import { ALL } from './user';
import { say } from './words';

export type Part = Parameters<typeof boardOf>[0][number];
const boardWith = (parts: readonly Part[]): string => writeDiagram(boardOf(parts, 2));
const required = { required: 'true' };
const button = (text: string, flow: string, id = 'go', answer?: string): Part => ({
  id,
  kind: BUTTON,
  text,
  data: { flow, ...(answer !== undefined && { answer }) },
});
/** The flow for expenses, and the two buttons with which it begins. */
export const CLAIMS = 'approvals';
export const [CLAIM, URGENT] = [
  say('Claim it', '申請する'),
  say('Claim it urgently', '急ぎで申請する'),
];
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
  button(CLAIM, CLAIMS),
];
/** Two buttons, each with a flow of its own, as it was before version 11. */
const boardOfExpenses = (members: string, categories: string): string =>
  boardWith([...partsOfExpenses(members, categories), button(URGENT, 'urgent', 'urgent')]);
/** Both begin the same flow, each in its own way. */
export const boardOfClaims = (members: string, categories: string): string =>
  boardWith([
    ...partsOfExpenses(members, categories).slice(0, -1),
    ...[CLAIM, URGENT].map((text, i) => button(text, CLAIMS, i === 0 ? 'go' : 'urgent', text)),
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
/** A title has to be there before somebody can have it. */
export const listOfTitles = (table: string): Part => ({
  id: 'titles',
  kind: 'rows',
  text: noteOf('TABLE titles'),
  data: { table, edits: ALL },
  span: 2,
});
export const boardOfPeople = (people: People, titles?: string): string =>
  boardWith([
    chartOf(people),
    ...listsOf(people),
    ...(titles === undefined ? [] : [listOfTitles(titles)]),
  ]);

/** What can be asked for: the boards that somebody has chosen for it. */
export const listOfBoards = (ids: readonly string[]): Part => ({
  id: 'forms',
  kind: 'cards',
  text: say('Forms', '申請書一覧'),
  data: { table: BOARDS, only: ids.join(' ') },
  span: 2,
});
/** The part with only those that are approved: the others are not spent yet. */
const approved = (part: Part, { state, own }: Columns): Part => ({
  ...part,
  data: { ...part.data, where: state, is: own?.states.done ?? STATES.done },
});
/** What was spent. A row opens on the board on which it is approved. */
export const boardOfSummary = (table: Table, columns: Columns, check: string): string =>
  writeDiagram(
    boardOf(partsOf(dashboardFor(table, [], check)).map((part) => approved(part, columns))),
  );
/** What came back to who asked for it. */
export const partForBack = (
  { id }: Table,
  { state, by, own }: Columns,
  { check, hides }: { check: string; hides: string },
): Part => ({
  id: 'back',
  kind: 'rows',
  text: say('Sent back to you', '差し戻された経費'),
  data: {
    table: id,
    where: by,
    is: ME,
    also: state,
    alsoIs: own?.states.back ?? STATES.back,
    opens: check,
    hides,
  },
  span: 2,
});
/** What is different for each one who looks at it. The last part is only for one of them. */
export const boardForYou = (table: Table, columns: Columns, check: string): string => {
  const { id, fields } = table;
  const [member, category, amount, day] = fields.slice(2);
  const { turn } = columns;
  // As few as there is room for on a phone
  const hides = `${asideIn(table)} ${category?.id ?? ''} ${day?.id ?? ''}`;
  return boardWith([
    {
      id: 'waiting',
      kind: 'rows',
      text: say('Assigned to you', '自分の担当'),
      data: { table: id, where: turn, is: ME, opens: check, hides: `${hides} ${turn}` },
      span: 2,
    },
    partForBack(table, columns, { check, hides: `${hides} ${member?.id ?? ''} ${turn}` }),
    {
      id: 'own',
      kind: 'rows',
      text: say('Your expenses', '自分の経費'),
      data: {
        table: id,
        where: member?.id ?? '',
        is: ME,
        opens: check,
        hides: `${hides} ${member?.id ?? ''}`,
      },
      span: 2,
    },
    listOfBoards(['claims']),
    approved(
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
      columns,
    ),
  ]);
};
