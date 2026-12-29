/** What the app kept with version 11: all that an expense has to say stood in its own row, by name. */
import type { Design } from '../src/store';
import { memoryStore } from './memoryStore';

const TABLES = `
CREATE TABLE units (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL,
  parent_id int REFERENCES units (id)
);
CREATE TABLE members (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL,
  unit_id int REFERENCES units (id),
  title varchar(80)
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
  note text,
  state varchar(80),
  assignee varchar(80),
  comment text
);`;

const NOTES = [
  ['TABLE units', 'Units'],
  ['TABLE members', 'Members'],
  ['TABLE categories', 'Categories'],
  ['TABLE expenses', 'Expenses'],
  ['COLUMN members.title', 'Title'],
  ['COLUMN expenses.title', 'What was it for'],
  ['COLUMN expenses.member_id', 'Requested by'],
  ['COLUMN expenses.amount', 'Amount'],
  ['COLUMN expenses.state', 'State'],
  ['COLUMN expenses.assignee', 'Assigned to'],
  ['COLUMN expenses.comment', 'Comment'],
] as const;

export async function keptWith11() {
  const [meguri, { tablesOf }, form, approvals, { approvalFor }, flows, written, boards] =
    await Promise.all([
      import('meguri/preact'),
      import('../src/tables'),
      import('../src/form'),
      import('../src/approvals'),
      import('../src/approvalBoards'),
      import('../src/seedFlows'),
      import('../src/written'),
      import('../src/seedBoards'),
    ]);
  const kept = memoryStore();
  const { store } = kept;
  const notes = NOTES.map(([what, note]) => `COMMENT ON ${what} IS '${note}';`);
  const database = meguri.diagramFromText([TABLES, ...notes].join('\n'));
  const [units, members, categories, expenses] = tablesOf(database);
  if (!units || !members || !categories || !expenses) throw new Error('there are no tables');
  const fresh = (table: typeof units, rows: readonly (readonly string[])[]) =>
    rows.map((values) => ({
      table: table.id,
      by: 'Ann',
      values: Object.fromEntries(table.fields.slice(1).map(({ id }, i) => [id, values[i] ?? ''])),
    }));
  const { STATES } = approvals;
  const expense = (title: string, member: string, more: readonly string[]) => [
    title,
    member,
    '1',
    '50',
    '2026-12-01',
    'true',
    '',
    ...more,
  ];
  await store.writeRows(
    [
      ...fresh(units, [['The company']]),
      ...fresh(members, [
        ['Aya Mori', '1', 'Director'],
        ['Mika Sato', '1', 'Team lead'],
        ['Ken Ito', '1', ''],
      ]),
      ...fresh(categories, [['Travel']]),
      ...fresh(expenses, [
        expense('Done', '2', [STATES.done]),
        expense('Waits', '3', [STATES.waits, 'Team lead']),
        expense('Back', '1', [STATES.back, 'Aya Mori', 'Which one?']),
        // Somebody wrote these in the DB
        expense('Else', '3', ['On hold', 'The bank', 'Later']),
      ]),
    ],
    [],
  );
  const [state = '', turn = '', comment = ''] = expenses.fields.slice(-3).map(({ id }) => id);
  const columns = { state, turn, comment, by: expenses.fields[2]?.id ?? '', isAsked: true };
  const { CLAIM, CLAIMS, URGENT, boardOfClaims, peopleIn } = boards;
  const people = peopleIn(units, members);
  const made = approvalFor(expenses, {
    columns,
    starts: [
      { text: CLAIM, way: flows.longWay(expenses.id) },
      { text: URGENT, way: flows.urgentWay(expenses.id) },
    ],
    ids: { flow: CLAIMS, check: 'check', progress: 'progress' },
  });
  const list = { table: expenses.id, opens: 'check' };
  const mine = [
    {
      id: 'waiting',
      kind: 'rows',
      text: 'Assigned to you',
      data: { ...list, where: turn, is: '@me' },
    },
    {
      id: 'sum',
      kind: 'stat',
      text: 'Spent',
      data: { table: expenses.id, where: state, is: STATES.done },
    },
  ];
  const design: Design = {
    version: 11,
    database: meguri.writeDiagram(database),
    people,
    boards: {
      you: { name: 'For you', form: meguri.writeDiagram(form.boardOf(mine)) },
      claims: { name: 'Claim', form: boardOfClaims(members.id, categories.id) },
      people: { name: 'Organization', form: boards.boardOfPeople(people) },
      ...written.asForms(made.boards),
    },
    flows: written.asDrawings(made.flows),
    applied: ['first'],
  };
  await store.writeDesign(design);
  return { ...kept, design, columns, tables: { units, members, categories, expenses } };
}
