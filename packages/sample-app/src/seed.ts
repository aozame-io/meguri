/** What is there at the first start, to try the app on: expenses of a small company. */
import {
  diagramFromForm,
  diagramFromText,
  workflowOf,
  writeDiagram,
  type Diagram,
} from 'meguri/preact';

import { drawn } from './flow';
import { BUTTON, dashboardFor, PARTS } from './form';
import type { Said, Store, Values } from './store';
import { tablesOf, type Table } from './tables';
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
const noteOf = (what: string): string => NOTES[what] ?? '';
const LIMIT = say('100', '10000');
const [AMOUNT, TITLE] = [noteOf('COLUMN expenses.amount'), noteOf('COLUMN expenses.title')];

const longFlow = (table: string): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', data: { approver: say('Team lead', 'チームリーダー') } },
      { id: 'large', kind: 'condition', data: { field: AMOUNT, over: LIMIT } },
      { id: 'director', kind: 'approval', data: { approver: say('Director', '部長') } },
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: YES },
      { id: 'line-4', from: 'large', to: 'save', text: NO },
      { id: 'line-5', from: 'director', to: 'save' },
      { id: 'line-6', from: 'save', to: 'done' },
    ],
  });
const shortFlow = (table: string): Diagram =>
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
const boardOfExpenses = (members: string, categories: string): string =>
  boardWith([
    { id: 'title', kind: 'text', text: TITLE, span: 2, data: required },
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
    { id: 'amount', kind: 'number', text: AMOUNT, data: required },
    { id: 'day', kind: 'date', text: noteOf('COLUMN expenses.spent_on'), data: required },
    { id: 'receipt', kind: 'yesNo', text: noteOf('COLUMN expenses.has_receipt'), span: 2 },
    { id: 'note', kind: 'long', text: noteOf('COLUMN expenses.note'), span: 2 },
    button(say('Claim it', '申請する'), 'approvals'),
  ]);
const boardOfMembers = (): string =>
  boardWith([
    { id: 'name', kind: 'text', text: noteOf('COLUMN members.name'), data: required },
    { id: 'section', kind: 'text', text: noteOf('COLUMN members.section') },
    button(say('Add', '登録する'), 'joining'),
  ]);

/** What stands on each of the first cards. */
type Claim = {
  /** For the fields `title`, `member`, `category` and `amount`: the value, and what is seen of it. */
  readonly said: readonly (readonly [value: string, text?: string])[];
  readonly approvals?: number;
  readonly isReturned?: boolean;
};

/** What was kept in the months before: for what, who, which category, how much, and how many months ago. */
const PAST: readonly (readonly [string, string, string, number, number])[] = [
  [say('Train to Nagoya', '名古屋出張の新幹線'), '1', '1', 220, 4],
  [say('Book on colors', '色の本'), '2', '2', 41, 4],
  [say('Keyboard', 'キーボード'), '3', '3', 180, 3],
  [say('Bus to a client', '取引先へのバス代'), '1', '1', 5, 3],
  [say('Tickets for a fair', '展示会の入場券'), '2', '2', 30, 2],
  [say('Desk lamp', 'デスクライト'), '2', '3', 65, 2],
  [say('Train to Sendai', '仙台出張の新幹線'), '3', '1', 230, 1],
  [say('Book on tests', 'テストの本'), '3', '2', 38, 1],
];
/** The amounts are in the money of the language. */
const UNIT = Number(say('1', '100'));
const dayBefore = (months: number): string => {
  const now = new Date();
  // The same day may not be there in a shorter month
  return new Date(Date.UTC(now.getFullYear(), now.getMonth() - months, 15))
    .toISOString()
    .slice(0, 10);
};

/** The number of a row is nobody's to fill in, so the columns begin behind it. */
const rowIn = (table: Table, values: readonly string[]): Values =>
  Object.fromEntries(table.fields.slice(1).map(({ id }, i) => [id, values[i] ?? '']));

/** Fills an empty store. The design comes last: with it the store is no longer empty. */
export async function seed(store: Store): Promise<void> {
  const database = diagramFromText([TABLES, ...notes].join('\n'));
  const tables = tablesOf(database);
  const [members, categories, expenses] = ['members', 'categories', 'expenses'].map((name) =>
    tables.find(({ title }) => title === NOTES[`TABLE ${name}`]),
  );
  if (members === undefined || categories === undefined || expenses === undefined)
    throw new Error('the first tables are not there');
  const [mika, ken, aya] = [
    say('Mika Sato', '佐藤 美香'),
    say('Ken Ito', '伊藤 健'),
    say('Aya Mori', '森 彩'),
  ];
  const [travel, books, equipment] = [
    say('Travel', '交通費'),
    say('Books', '書籍'),
    say('Equipment', '備品'),
  ];
  const rows: (readonly [Table, readonly string[]])[] = [
    [members, [mika, say('Sales', '営業')]],
    [members, [ken, say('Design', 'デザイン')]],
    [members, [aya, say('Development', '開発')]],
    [categories, [travel]],
    [categories, [books]],
    [categories, [equipment]],
    ...PAST.map(
      ([title, member, category, amount, months]) =>
        [
          expenses,
          [title, member, category, String(amount * UNIT), dayBefore(months), 'true'],
        ] as const,
    ),
  ];
  // One after another, as each gets the next number
  await rows.reduce(async (before, [table, values]) => {
    await before;
    await store.addRow(table.id, rowIn(table, values));
  }, Promise.resolve());

  const flow = longFlow(expenses.id);
  const claims: Claim[] = [
    {
      said: [
        [say('Train to Osaka', '大阪出張の新幹線')],
        ['1', mika],
        ['1', travel],
        [say('280', '28000')],
      ],
      approvals: 1,
    },
    { said: [[say('Book on type', '書体の本')], ['2', ken], ['2', books], [say('32', '3200')]] },
    {
      said: [[say('Monitor', 'モニター')], ['3', aya], ['3', equipment], [say('450', '45000')]],
      isReturned: true,
    },
    {
      said: [
        [say('Bus to a client', '取引先へのバス代')],
        ['1', mika],
        ['1', travel],
        [say('4', '440')],
      ],
      approvals: 1,
    },
  ];
  const day = new Date().toISOString().slice(0, 10);
  const names = ['title', 'member', 'category', 'amount'];
  const [, title, member, category, amount, date, receipt] = expenses.fields;
  const columns = [title, member, category, amount];
  await claims.reduce(async (before, { said, approvals = 0, isReturned = false }, i) => {
    await before;
    const own = said.map(([value, text = value], at): Said => ({
      id: names[at] ?? '',
      title: columns[at]?.title ?? '',
      value,
      text,
    }));
    const all: Said[] = [
      ...own,
      { id: 'day', title: date?.title ?? '', value: day, text: day },
      { id: 'receipt', title: receipt?.title ?? '', value: 'true', text: YES },
    ];
    // The last one is done: it was not much
    const isDone = i === claims.length - 1;
    const values = rowIn(
      expenses,
      all.map(({ value }) => value),
    );
    await store.putRun(
      {
        id: `claim-${i}`,
        at: new Date(Date.now() - (claims.length - i) * 60_000).toISOString(),
        board: 'claims',
        flow: 'approvals',
        said: all,
        way: workflowOf(flow),
        approvals,
        saved: isDone ? ['save'] : [],
        isReturned,
      },
      isDone ? [{ table: expenses.id, values }] : [],
    );
  }, Promise.resolve());
  const [sales, design] = [say('Sales', '営業'), say('Design', 'デザイン')];
  await store.writeDesign({
    database: writeDiagram(database),
    organization: {
      units: [
        { id: 'all', name: say('The company', '全社') },
        { id: 'sales', name: sales, parent: 'all' },
        { id: 'design', name: design, parent: 'all' },
      ],
      members: [
        { id: 'aya', name: aya, unit: 'all', title: say('Director', '部長') },
        { id: 'mika', name: mika, unit: 'sales', title: say('Team lead', 'チームリーダー') },
        { id: 'ken', name: ken, unit: 'design' },
      ],
    },
    boards: {
      claims: {
        name: say('Claim an expense', '経費の申請'),
        form: boardOfExpenses(members.id, categories.id),
      },
      summary: {
        name: say('Expenses at a glance', '経費のまとめ'),
        form: writeDiagram(dashboardFor(expenses, [], 'claims')),
      },
      members: { name: say('Add a member', '社員の登録'), form: boardOfMembers() },
    },
    flows: {
      approvals: { name: say('Approve an expense', '経費の承認'), drawing: writeDiagram(flow) },
      joining: {
        name: say('Keep a member', '社員の保存'),
        drawing: writeDiagram(shortFlow(members.id)),
      },
    },
  });
}
