/** What is there at the first start, to try the app on: expenses of a small company. */
import { diagramFromText, writeDiagram } from 'meguri/preact';

import { approvalFor } from './approvalBoards';
import { STATES } from './approvals';
import { FORM } from './appTables';
import { PEOPLE_BOARD } from './route';
import {
  boardForYou,
  boardOfExpenses,
  boardOfPeople,
  boardOfSummary,
  peopleIn,
  PEOPLE_NAME,
} from './seedBoards';
import { longWay, urgentWay } from './seedFlows';
import { FIRST_TABLES, noteOf } from './seedTables';
import type { Store, Values } from './store';
import { nowHere, tablesOf, type Table } from './tables';
import { VERSION } from './upgrade';
import { say } from './words';
import { asDrawings, asForms } from './written';

/** What was kept in the months before: for what, who, which category, how much, and how many months ago. */
const PAST: readonly (readonly [string, string, string, number, number])[] = [
  [say('Train to Nagoya', '名古屋出張の新幹線'), '2', '1', 220, 4],
  [say('Book on colors', '色の本'), '3', '2', 41, 4],
  [say('Keyboard', 'キーボード'), '1', '3', 180, 3],
  [say('Bus to a client', '取引先へのバス代'), '2', '1', 5, 3],
  [say('Tickets for a fair', '展示会の入場券'), '3', '2', 30, 2],
  [say('Desk lamp', 'デスクライト'), '3', '3', 65, 2],
  [say('Train to Sendai', '仙台出張の新幹線'), '1', '1', 230, 1],
  [say('Book on tests', 'テストの本'), '1', '2', 38, 1],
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
  const database = diagramFromText(FIRST_TABLES);
  const tables = tablesOf(database);
  const [units, members, categories, expenses] = ['units', 'members', 'categories', 'expenses'].map(
    (name) => tables.find(({ title }) => title === noteOf(`TABLE ${name}`)),
  );
  if (
    units === undefined ||
    members === undefined ||
    categories === undefined ||
    expenses === undefined
  )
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
  const [lead, day] = [say('Team lead', 'チームリーダー'), nowHere().slice(0, 10)];
  /** What is on its way: for what, who, which category, how much, when, with a receipt, a note, how it stands, who has it now, and what they say. */
  const claims = [
    [
      say('Train to Osaka', '大阪出張の新幹線'),
      '2',
      '1',
      say('280', '28000'),
      day,
      'true',
      '',
      STATES.waits,
      say('Director', '部長'),
    ],
    [
      say('Book on type', '書体の本'),
      '3',
      '2',
      say('32', '3200'),
      day,
      'true',
      '',
      STATES.waits,
      lead,
    ],
    [
      say('Monitor', 'モニター'),
      '1',
      '3',
      say('450', '45000'),
      day,
      'true',
      '',
      STATES.back,
      aya,
      say('Which one is it?', '型番も書いてください。'),
    ],
  ];
  const rows: (readonly [Table, readonly string[]])[] = [
    [units, [say('The company', '全社')]],
    [units, [say('Sales', '営業'), '1']],
    [units, [say('Design', 'デザイン'), '1']],
    [members, [aya, '1', say('Director', '部長')]],
    [members, [mika, '2', say('Team lead', 'チームリーダー')]],
    [members, [ken, '3']],
    [categories, [travel]],
    [categories, [books]],
    [categories, [equipment]],
    ...PAST.map(
      ([title, member, category, amount, months]) =>
        [
          expenses,
          [
            title,
            member,
            category,
            String(amount * UNIT),
            dayBefore(months),
            'true',
            '',
            STATES.done,
          ],
        ] as const,
    ),
    ...claims.map((claim) => [expenses, claim] as const),
  ];
  await store.writeRows(
    rows.map(([table, values]) => ({ table: table.id, values: rowIn(table, values) })),
    [],
  );

  const people = peopleIn(units, members);
  const [state = '', turn = '', comment = ''] = expenses.fields.slice(-3).map(({ id }) => id);
  const columns = { state, turn, comment, by: expenses.fields[2]?.id ?? '', isAsked: true };
  const check = 'check';
  const made = approvalFor(expenses, {
    columns,
    ways: [longWay(expenses.id), urgentWay(expenses.id)],
    ids: { approve: 'approve', back: 'back', again: 'again', check, progress: 'progress' },
  });
  const [ask, urgent] = made.asks;
  if (ask === undefined || urgent === undefined) throw new Error('the first flows are not there');
  await store.writeDesign({
    version: VERSION,
    database: writeDiagram(database),
    people,
    boards: {
      you: {
        name: say('For you', 'マイページ'),
        form: boardForYou(expenses, { state, turn, check }),
      },
      claims: {
        name: say('Claim an expense', '経費の申請'),
        kind: FORM,
        form: boardOfExpenses(members.id, categories.id),
      },
      ...asForms(made.boards),
      summary: {
        name: say('Expenses at a glance', '経費のまとめ'),
        form: boardOfSummary(expenses, { state, check }),
      },
      [PEOPLE_BOARD]: { name: PEOPLE_NAME, form: boardOfPeople(people) },
    },
    flows: asDrawings({
      approvals: { name: made.names.ask, drawing: ask },
      urgent: {
        name: say('Expenses: ask urgently', '経費：急ぎで申請する'),
        drawing: urgent,
      },
      ...made.flows,
    }),
  });
}
