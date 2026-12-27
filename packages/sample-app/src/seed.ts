/** What is there at the first start, to try the app on: expenses of a small company. */
import {
  diagramFromForm,
  diagramFromText,
  workflowOf,
  writeDiagram,
  type Diagram,
} from 'meguri/preact';

import { drawn, flowFrom } from './flow';
import { kindsOf } from './form';
import type { Store, Values } from './store';
import { firstValues, tablesOf, type Table } from './tables';
import { NO, say, YES } from './words';

const TABLES = `
CREATE TABLE members (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL,
  section varchar(80)
);
CREATE TABLE categories (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL UNIQUE
);
CREATE TABLE expenses (
  id int PRIMARY KEY,
  title varchar(120) NOT NULL,
  member_id int NOT NULL REFERENCES members (id),
  category_id int NOT NULL REFERENCES categories (id),
  amount int NOT NULL,
  spent_on date NOT NULL DEFAULT CURRENT_DATE,
  has_receipt boolean NOT NULL DEFAULT true,
  note text
);`;
const NOTES: Readonly<Record<string, string>> = {
  'TABLE members': say('Members', '社員'),
  'COLUMN members.id': say('No.', '番号'),
  'COLUMN members.name': say('Name', '名前'),
  'COLUMN members.section': say('Section', '部署'),
  'TABLE categories': say('Categories', '費目'),
  'COLUMN categories.id': say('No.', '番号'),
  'COLUMN categories.name': say('Category', '費目名'),
  'TABLE expenses': say('Expenses', '経費'),
  'COLUMN expenses.id': say('No.', '番号'),
  'COLUMN expenses.title': say('What was it for', '件名'),
  'COLUMN expenses.member_id': say('Who', '申請した人'),
  'COLUMN expenses.category_id': say('Category', '費目'),
  'COLUMN expenses.amount': say('Amount', '金額'),
  'COLUMN expenses.spent_on': say('Day', '使った日'),
  'COLUMN expenses.has_receipt': say('There is a receipt', '領収書がある'),
  'COLUMN expenses.note': say('Anything else', '補足'),
};
const notes = Object.entries(NOTES).map(([what, note]) => `COMMENT ON ${what} IS '${note}';`);
/** The ids of the first board and the first flow. */
const [CLAIMS, APPROVALS] = ['claims', 'approvals'];
const LIMIT = say('100', '10000');

const longFlow = (amount: string): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', data: { approver: say('Team lead', 'チームリーダー') } },
      { id: 'large', kind: 'condition', data: { field: amount, over: LIMIT } },
      { id: 'director', kind: 'approval', data: { approver: say('Director', '部長') } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: YES },
      { id: 'line-4', from: 'large', to: 'done', text: NO },
      { id: 'line-5', from: 'director', to: 'done' },
    ],
  });
const formOfExpenses = (table: Table, ids: readonly string[]): Diagram => {
  const [title = '', member = '', category = '', amount = '', day = '', receipt = '', note = ''] =
    ids;
  const wide = new Set([title, receipt, note]);
  return diagramFromForm(
    [title, member, category, amount, day, receipt, note].map((id) => ({
      id,
      kind: id,
      span: wide.has(id) ? 2 : 1,
    })),
    { steps: kindsOf(table), columns: 2 },
  );
};

type Sample = { table: Table; said: readonly string[]; approvals?: number; isReturned?: boolean };

/** Fills an empty store. The design comes last: with it the store is no longer empty. */
export async function seed(store: Store): Promise<void> {
  const database = diagramFromText([TABLES, ...notes].join('\n'));
  const tables = tablesOf(database);
  const [members, categories, expenses] = ['members', 'categories', 'expenses'].map((name) =>
    tables.find(({ title }) => title === NOTES[`TABLE ${name}`]),
  );
  if (members === undefined || categories === undefined || expenses === undefined)
    throw new Error('the first tables are not there');
  // The number of a row is nobody's to fill in, so the columns begin behind it
  const columns = expenses.fields.slice(1).map(({ id }) => id);
  const flow = longFlow(columns[3] ?? '');

  const people: Sample[] = [
    [say('Mika Sato', '佐藤 美香'), say('Sales', '営業')],
    [say('Ken Ito', '伊藤 健'), say('Design', 'デザイン')],
    [say('Aya Mori', '森 彩'), say('Development', '開発')],
  ].map((said) => ({ table: members, said }));
  const kinds: Sample[] = [
    say('Travel', '交通費'),
    say('Books', '書籍'),
    say('Equipment', '備品'),
  ].map((name) => ({ table: categories, said: [name] }));
  const claims: Sample[] = [
    {
      table: expenses,
      said: [say('Train to Osaka', '大阪出張の新幹線'), '1', '1', say('280', '28000')],
      approvals: 1,
    },
    { table: expenses, said: [say('Book on type', '書体の本'), '2', '2', say('32', '3200')] },
    {
      table: expenses,
      said: [say('Monitor', 'モニター'), '3', '3', say('450', '45000')],
      isReturned: true,
    },
    {
      table: expenses,
      said: [say('Bus to a client', '取引先へのバス代'), '1', '1', say('4', '440')],
      approvals: 1,
    },
  ];
  // One after another, as each gets the next number
  await [...people, ...kinds, ...claims].reduce(async (before, sample) => {
    await before;
    const { table, said, approvals = 0, isReturned = false } = sample;
    const isClaim = table === expenses;
    const own = table.fields.slice(1).flatMap(({ id }, i) => {
      const value = said[i];
      return value === undefined ? [] : [[id, value] as const];
    });
    const values: Values = { ...firstValues(table), ...Object.fromEntries(own) };
    const way = workflowOf(isClaim ? flow : flowFrom());
    await store.addRow(table.id, {
      values,
      way,
      approvals,
      isReturned,
      ...(isClaim && { board: CLAIMS, flow: APPROVALS }),
    });
  }, Promise.resolve());
  await store.writeDesign({
    database: writeDiagram(database),
    boards: {
      [CLAIMS]: {
        name: say('Claim an expense', '経費の申請'),
        table: expenses.id,
        form: writeDiagram(formOfExpenses(expenses, columns)),
        flow: APPROVALS,
      },
      members: { name: say('Add a member', '社員の登録'), table: members.id },
    },
    flows: {
      [APPROVALS]: {
        name: say('Approve an expense', '経費の承認'),
        drawing: writeDiagram(flow),
      },
    },
  });
}
