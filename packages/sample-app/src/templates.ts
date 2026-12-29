/** What is wanted often, ready to be used. A template leaves boards, flows and a table like any others. */
import type { Diagram } from 'meguri/preact';

import { approvalFor } from './approvalBoards';
import { STATES, type Columns } from './approvals';
import { FORM } from './appTables';
import { freeTitle, withTableFor } from './design';
import { flowFrom } from './flow';
import { asideIn, boardOf, BUTTON, CHOICE } from './form';
import {
  isOfNames,
  RECORDS,
  STATE_NAMES,
  withNames,
  withRecords,
  withStanding,
  type Names,
} from './normal';
import { wayOver } from './seedFlows';
import type { Organization } from './store';
import { tablesOf, type Asks, type Table } from './tables';
import type { Kept } from './useKept';
import { say } from './words';

type Asked = {
  readonly title: string;
  readonly asks: Asks;
  readonly isLoose?: boolean;
  /** What can be chosen, which is in a table of its own. */
  readonly names?: readonly string[];
};
type Template = {
  readonly name: string;
  readonly fields: readonly Asked[];
  /** What is on its button. */
  readonly text: string;
  readonly isApproved: boolean;
};
const SEND = say('Send', '申請する');
export const TEMPLATES: readonly Template[] = [
  {
    name: say('Expense', '経費の精算'),
    fields: [
      { title: say('What was it for', '件名'), asks: 'text' },
      { title: say('Amount', '金額'), asks: 'number' },
      { title: say('Day', '使った日'), asks: 'date' },
      { title: say('Note', '補足'), asks: 'long', isLoose: true },
    ],
    text: SEND,
    isApproved: true,
  },
  {
    name: say('Leave', '休暇の申請'),
    fields: [
      {
        title: say('Kind of leave', '休暇の種類'),
        asks: 'row',
        names: [
          say('Paid leave', '年次有給休暇'),
          say('Sick leave', '病気休暇'),
          say('Family event', '慶弔休暇'),
        ],
      },
      { title: say('First day', '開始日'), asks: 'date' },
      { title: say('Last day', '終了日'), asks: 'date' },
      { title: say('Reason', '理由'), asks: 'long', isLoose: true },
    ],
    text: SEND,
    isApproved: true,
  },
  {
    name: say('Purchase', '備品の購入'),
    fields: [
      { title: say('What to buy', '品名'), asks: 'text' },
      { title: say('How many', '数量'), asks: 'number' },
      { title: say('Amount', '金額'), asks: 'number' },
      { title: say('Reason', '理由'), asks: 'long', isLoose: true },
    ],
    text: SEND,
    isApproved: true,
  },
  {
    name: say('Inquiry', '問い合わせ'),
    fields: [
      { title: say('Subject', '件名'), asks: 'text' },
      { title: say('Name', '名前'), asks: 'text' },
      { title: say('Contact', '連絡先'), asks: 'text', isLoose: true },
      { title: say('Message', '内容'), asks: 'long' },
    ],
    text: say('Send', '送信する'),
    isApproved: false,
  },
];

/** Somebody with a title, if there is one. With a name that nobody has, everybody can approve. */
const approverIn = ({ members }: Organization): string =>
  members.find(({ title }) => title !== undefined && title !== '')?.title ??
  say('Approver', '承認者');

const boardFor = (
  { fields, text }: Template,
  {
    flow,
    table,
    hides,
    check,
    tableOf,
  }: {
    flow: string;
    table: string;
    hides: string;
    check: string | undefined;
    /** Where the names are that a field lets choose. */
    tableOf: (title: string) => string | undefined;
  },
): Diagram =>
  boardOf(
    [
      ...fields.map(({ title, asks, isLoose }, i) => ({
        id: `field-${i}`,
        kind: asks === 'row' ? CHOICE : asks,
        text: title,
        data: {
          ...(isLoose !== true && { required: 'true' }),
          ...(asks === 'row' && { table: tableOf(title) ?? '' }),
        },
        span: asks === 'number' || asks === 'date' ? 1 : 2,
      })),
      { id: 'go', kind: BUTTON, text, data: { flow }, span: 2 },
      {
        id: 'sent',
        kind: 'rows',
        text: say('So far', 'これまでの分'),
        data: { table, hides, ...(check !== undefined && { opens: check }) },
        span: 2,
      },
    ],
    2,
  );

/** The tables with names that it needs: those that are there are used on. */
function namesFor(kept: Kept, { fields, isApproved }: Template, approver: string) {
  const { people, rows } = kept;
  const all = tablesOf(kept.database);
  const refers = all
    .find(({ id }) => id === people?.members.table)
    ?.fields.find(({ id }) => id === people?.members.title)?.refers?.table;
  const titles = all.find((table) => table.id === refers && isOfNames(table))?.id;
  const wanted = [
    ...fields.flatMap(({ title, names }) =>
      names === undefined ? [] : [{ title, column: title, names }],
    ),
    ...(isApproved ? [STATE_NAMES] : []),
    ...(isApproved && titles !== undefined
      ? [{ id: titles, title: '', column: '', names: [approver] }]
      : []),
  ];
  return wanted.reduce<{ database: Diagram; all: ReadonlyMap<string, Names> }>(
    ({ database, all: before }, one) => {
      const made = withNames(database, rows, one);
      return { database: made.database, all: new Map([...before, [one.title, made] as const]) };
    },
    { database: kept.database, all: new Map() },
  );
}
/** Fills the empty board, and makes the flow and the tables that belong to it. */
export async function fromTemplate(
  kept: Kept,
  tables: readonly Table[],
  { board, template }: { board: string; template: Template },
): Promise<void> {
  const { name, fields, isApproved } = template;
  const flow = crypto.randomUUID();
  const { flows, boards, people } = kept;
  const approver = approverIn(kept.organization);
  const { database: before, all: names } = namesFor(kept, template, approver);
  const tableOf = (title: string): string | undefined => names.get(title)?.table;
  const made = withTableFor(
    before,
    freeTitle(name, tables),
    fields.map(({ title, asks }) => {
      const from = tableOf(title);
      return { title, asks, refers: from === undefined ? undefined : { table: from, field: '' } };
    }),
  );
  const { id } = made;
  const fill = (hides: string, check?: string): void =>
    kept.changeBoard(board, {
      name: freeTitle(name, Object.values(boards)),
      kind: FORM,
      form: boardFor(template, { flow, table: id, hides, check, tableOf }),
    });
  const states = tableOf(STATE_NAMES.title);
  if (!isApproved || states === undefined) {
    kept.changeDatabase(made.database);
    kept.changeFlow(flow, { name: freeTitle(name, Object.values(flows)), drawing: flowFrom(id) });
    fill('');
    return;
  }
  const [titles, members] = [tableOf(''), people?.members.table];
  const { database: standing, ...own } = withStanding(made.database, id, {
    states,
    ...(titles !== undefined && { titles }),
    ...(members !== undefined && { members }),
  });
  const table = tablesOf(standing).find((one) => one.id === id);
  if (table === undefined) return;
  const { database, records } = withRecords(standing, table, {
    title: freeTitle(say(`${RECORDS}: ${table.title}`, `${table.title}の${RECORDS}`), tables),
    states,
    members,
  });
  kept.changeDatabase(database);
  // How the names are called in the DB is only known once they are there
  const numbers = new Map([...names].map(([title, one]) => [title, new Map(one.ids)] as const));
  const fresh = [...names].flatMap(([title, one]) => one.fresh.map((row) => ({ title, row })));
  const isKept = await kept.writeRows({ fresh: fresh.map(({ row }) => row), put: [] }, (rows) => {
    rows.forEach((row, i) => {
      const [text = ''] = Object.values(row.values);
      numbers.get(fresh[i]?.title ?? '')?.set(text, row.id);
    });
  });
  if (!isKept) return;
  const numberOf = (state: string): string => numbers.get(STATE_NAMES.title)?.get(state) ?? '';
  const columns: Columns = {
    ...own,
    comment: '',
    isAsked: false,
    own: {
      states: {
        waits: numberOf(STATES.waits),
        back: numberOf(STATES.back),
        done: numberOf(STATES.done),
      },
      titles: numbers.get('') ?? new Map<string, string>(),
      records,
    },
  };
  const ids = { flow, check: crypto.randomUUID(), progress: crypto.randomUUID() };
  const approval = approvalFor(table, {
    columns,
    starts: [{ way: wayOver(id, approver) }],
    ids,
  });
  // The board comes first in the list, and behind it what belongs to it
  fill(asideIn(table), ids.check);
  Object.entries(approval.flows).forEach(([one, now]) =>
    kept.changeFlow(one, { ...now, name: freeTitle(now.name, Object.values(flows)) }),
  );
  Object.entries(approval.boards).forEach(([one, now]) =>
    kept.changeBoard(one, { ...now, name: freeTitle(now.name, Object.values(boards)) }),
  );
}
