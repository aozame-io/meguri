/** What is there at the first start, to try the app on: expenses of a small company. */
import { diagramFromText, writeDiagram } from 'meguri/preact';

import { approvalFor } from './approvalBoards';
import { FORM } from './appTables';
import { STATE_NAMES, recordsIn } from './normal';
import { PEOPLE_BOARD } from './route';
import {
  CLAIM,
  CLAIMS,
  URGENT,
  boardForYou,
  boardOfClaims,
  boardOfPeople,
  boardOfSummary,
  peopleIn,
  PEOPLE_NAME,
} from './seedBoards';
import { DIRECTOR, LEAD, LIMIT, longWay, urgentWay } from './seedFlows';
import { FIRST_TABLES, noteOf } from './seedTables';
import { firstViews } from './seedViews';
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
  const tableOf = (name: string): Table => {
    const found = tables.find(({ title }) => title === noteOf(`TABLE ${name}`));
    if (found === undefined) throw new Error('the first tables are not there');
    return found;
  };
  const [units, members, expenses, approvals] = [
    tableOf('units'),
    tableOf('members'),
    tableOf('expenses'),
    tableOf('approvals'),
  ];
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
  const day = nowHere().slice(0, 10);
  // The store counts the rows from 1
  const [director, lead] = ['1', '2'];
  const [waits, back, done] = ['1', '2', '3'];
  /** What is on its way: for what, who, which category, how much, when, with a receipt, a note, how it stands, and who has it now. */
  const claims = [
    [say('Train to Osaka', '大阪出張の新幹線'), '2', '1', 280, waits, director],
    [say('Book on type', '書体の本'), '3', '2', 32, waits, lead],
    [say('Monitor', 'モニター'), '1', '3', 450, back, ''],
  ] as const;
  /** What was decided so far: about which expense, by whom, with what result, what they said, and when. */
  const past = PAST.flatMap((expense, i): string[][] => {
    const [amount, months] = [expense[3], expense[4]];
    const at = `${dayBefore(months)}T10:00`;
    const first = [String(i + 1), '2', done, '', at];
    return amount * UNIT > Number(LIMIT)
      ? [first, [String(i + 1), '1', done, '', at.replace('10:00', '15:00')]]
      : [first];
  });
  const decided = [
    ...past,
    [String(PAST.length + 1), '2', done, '', nowHere()],
    [
      String(PAST.length + 3),
      '2',
      back,
      say('Which one is it?', '型番も書いてください。'),
      nowHere(),
    ],
  ];
  const rows: (readonly [Table, readonly string[]])[] = [
    [units, [say('The company', '全社')]],
    [units, [say('Sales', '営業'), '1']],
    [units, [say('Design', 'デザイン'), '1']],
    [tableOf('titles'), [DIRECTOR]],
    [tableOf('titles'), [LEAD]],
    ...STATE_NAMES.names.map((name) => [tableOf('states'), [name]] as const),
    [members, [aya, '1', director]],
    [members, [mika, '2', lead]],
    [members, [ken, '3']],
    ...[travel, books, equipment].map((name) => [tableOf('categories'), [name]] as const),
    ...PAST.map(
      ([title, member, category, amount, months]) =>
        [
          expenses,
          [title, member, category, String(amount * UNIT), dayBefore(months), 'true', '', done],
        ] as const,
    ),
    ...claims.map(
      ([title, member, category, amount, state, turn]) =>
        [
          expenses,
          [title, member, category, String(amount * UNIT), day, 'true', '', state, turn],
        ] as const,
    ),
    ...decided.map((values) => [approvals, values] as const),
  ];
  await store.writeRows(
    rows.map(([table, values]) => ({ table: table.id, values: rowIn(table, values) })),
    [],
  );

  const people = peopleIn(units, members);
  const [state = '', turn = ''] = expenses.fields.slice(-2).map(({ id }) => id);
  const columns = {
    state,
    turn,
    comment: '',
    by: expenses.fields[2]?.id ?? '',
    isAsked: true,
    own: {
      states: { waits, back, done },
      titles: new Map([
        [DIRECTOR, director],
        [LEAD, lead],
      ]),
      records: recordsIn(approvals),
    },
  };
  const check = 'check';
  const made = approvalFor(expenses, {
    columns,
    starts: [
      { text: CLAIM, way: longWay(expenses.id) },
      { text: URGENT, way: urgentWay(expenses.id) },
    ],
    ids: { flow: CLAIMS, check, progress: 'progress' },
  });
  await store.writeDesign({
    version: VERSION,
    database: writeDiagram(database),
    people,
    views: firstViews({ people, expenses, records: approvals }),
    boards: {
      you: {
        name: say('For you', 'マイページ'),
        form: boardForYou(expenses, columns, check),
      },
      claims: {
        name: say('Claim an expense', '経費の申請'),
        kind: FORM,
        form: boardOfClaims(members.id, tableOf('categories').id),
      },
      ...asForms(made.boards),
      summary: {
        name: say('Expenses at a glance', '経費のまとめ'),
        form: boardOfSummary(expenses, columns, check),
      },
      [PEOPLE_BOARD]: { name: PEOPLE_NAME, form: boardOfPeople(people, tableOf('titles').id) },
    },
    flows: asDrawings(made.flows),
  });
}
