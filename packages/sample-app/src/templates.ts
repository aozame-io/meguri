/** What is wanted often, ready to be used. A template leaves boards, flows and a table like any others. */
import type { Diagram } from 'meguri/preact';

import { approvalFor, newIds } from './approvalBoards';
import { withColumns } from './approvals';
import { FORM } from './appTables';
import { freeTitle, withTableFor } from './design';
import { flowFrom } from './flow';
import { asideIn, boardOf, BUTTON } from './form';
import { wayOver } from './seedFlows';
import type { Organization } from './store';
import { tablesOf, type Asks, type Table } from './tables';
import type { Kept } from './useKept';
import { say } from './words';

type Asked = { readonly title: string; readonly asks: Asks; readonly isLoose?: boolean };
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
      { title: say('Kind of leave', '休暇の種類'), asks: 'text' },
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
  }: {
    flow: string;
    table: string;
    hides: string;
    check: string | undefined;
  },
): Diagram =>
  boardOf(
    [
      ...fields.map(({ title, asks, isLoose }, i) => ({
        id: `field-${i}`,
        kind: asks,
        text: title,
        data: isLoose === true ? {} : { required: 'true' },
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

/** Fills the empty board, and makes the flow and the table that belong to it. */
export function fromTemplate(
  kept: Kept,
  tables: readonly Table[],
  { board, template }: { board: string; template: Template },
): void {
  const { name, fields, isApproved } = template;
  const flow = crypto.randomUUID();
  const { flows, boards } = kept;
  const made = withTableFor(
    kept.database,
    freeTitle(name, tables),
    fields.map(({ title, asks }) => ({ title, asks, refers: undefined })),
  );
  const { id } = made;
  const fill = (hides: string, check?: string): void =>
    kept.changeBoard(board, {
      name: freeTitle(name, Object.values(boards)),
      kind: FORM,
      form: boardFor(template, { flow, table: id, hides, check }),
    });
  if (!isApproved) {
    kept.changeDatabase(made.database);
    kept.changeFlow(flow, { name: freeTitle(name, Object.values(flows)), drawing: flowFrom(id) });
    fill('');
    return;
  }
  const { database, columns } = withColumns(made.database, id);
  const table = tablesOf(database).find((one) => one.id === id);
  if (table === undefined) return;
  kept.changeDatabase(database);
  const ids = newIds();
  const approval = approvalFor(table, {
    columns,
    ways: [wayOver(id, approverIn(kept.organization))],
    ids,
  });
  const [drawing = flowFrom(id)] = approval.asks;
  // The board comes first in the list, and behind it what belongs to it
  fill(asideIn(table), ids.check);
  Object.entries({ [flow]: { name: approval.names.ask, drawing }, ...approval.flows }).forEach(
    ([one, own]) =>
      kept.changeFlow(one, { ...own, name: freeTitle(own.name, Object.values(flows)) }),
  );
  Object.entries(approval.boards).forEach(([one, own]) =>
    kept.changeBoard(one, { ...own, name: freeTitle(own.name, Object.values(boards)) }),
  );
}
