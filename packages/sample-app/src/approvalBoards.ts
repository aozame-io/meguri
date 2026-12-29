/** The boards for approvals, which are boards like any others, and all that belongs to them. */
import { workflowOf, type Diagram, type Workflow } from 'meguri/preact';

import { flowForApproval, PRESSES, STATES, statesOf, TITLES, type Columns } from './approvals';
import { asideIn, boardOf, BUTTON, CHOICE } from './form';
import { RECORDS } from './normal';
import { PRESSER } from './sets';
import { OPEN_ROW, type Table } from './tables';
import { awaitedIn } from './waits';
import { say } from './words';

type Part = Parameters<typeof boardOf>[0][number];
/** What somebody says with the press, and what was said before. */
export const partsForRecords = ({ own }: Columns): readonly [Part, Part] | undefined =>
  own && [
    { id: 'comment', kind: 'long', text: TITLES.comment, data: { fills: 'true' }, span: 2 },
    {
      id: 'records',
      kind: 'rows',
      text: RECORDS,
      data: {
        table: own.records.table,
        where: own.records.of,
        is: OPEN_ROW,
        hides: `${own.records.number} ${own.records.of}`,
      },
      span: 2,
    },
  ];
/** The board on which a row goes on that waits in a flow: what is in it, and each of the buttons that are waited for. */
export const boardForWaits = (
  { fields }: Table,
  {
    way,
    flow,
    turnFor,
    fills,
    more = [],
  }: {
    way: Workflow;
    flow: string;
    /** The column that says for whom a button is. Without it they are for everybody. */
    turnFor?: (answer: string) => string;
    /** The column that can be filled in there. The rest is only looked at. */
    fills?: string;
    /** What is there besides. That to be filled in comes before the buttons. */
    more?: readonly Part[];
  },
): Diagram =>
  boardOf(
    [
      ...fields
        .filter(({ isNumbered }) => !isNumbered)
        .map(({ id, title, asks, refers }) => ({
          id,
          kind: asks === 'row' ? CHOICE : asks,
          text: title,
          data: {
            ...(refers !== undefined && { table: refers.table }),
            ...(id === fills && { fills: 'true' }),
          },
          span: asks === 'long' ? 2 : 1,
        })),
      ...more.slice(0, 1),
      ...awaitedIn(way).map((answer, i) => ({
        id: `go-${String(i)}`,
        kind: BUTTON,
        text: answer,
        data: {
          flow,
          answer,
          ...(turnFor !== undefined && {
            when: fields.find(({ id }) => id === turnFor(answer))?.title ?? '',
            whenIs: PRESSER,
          }),
        },
        span: 1,
      })),
      ...more.slice(1),
    ],
    2,
  );
/** The board on which it is seen how far all of them are. */
export const boardForProgress = (
  table: Table,
  { columns, check }: { columns: Columns; check: string },
): Diagram => {
  const { id, title } = table;
  const list = { table: id, opens: check, hides: asideIn(table) };
  const states = statesOf(columns);
  return boardOf(
    [
      ...(['waits', 'back', 'done'] as const).map((state, i) => ({
        id: `count-${String(i)}`,
        kind: 'stat',
        text: STATES[state],
        data: { table: id, where: columns.state, is: states[state] },
        span: 1,
      })),
      {
        id: 'waiting',
        kind: 'rows',
        text: STATES.waits,
        data: { ...list, where: columns.state, is: states.waits },
        span: 3,
      },
      { id: 'all', kind: 'rows', text: title, data: list, span: 3 },
    ],
    3,
  );
};
/** What the flow of a table and its boards are called. */
export const namesFor = (title: string) => ({
  flow: say(`${title}: from asking to approval`, `${title}の申請から承認まで`),
  check: say(`Approve: ${title}`, `${title}の承認`),
  progress: say(`Progress: ${title}`, `${title}の進み具合`),
});

type Ids = { readonly flow: string; readonly check: string; readonly progress: string };
/** The flow and the boards for one table, by their ids. */
export function approvalFor(
  table: Table,
  {
    columns,
    starts,
    ids: { flow, check, progress },
  }: { columns: Columns; starts: Parameters<typeof flowForApproval>[2]; ids: Ids },
) {
  const names = namesFor(table.title);
  const drawing = flowForApproval(table, columns, starts);
  const { turn, by, comment: fills, own } = columns;
  const form = boardForWaits(table, {
    way: workflowOf(drawing),
    flow,
    // What is sent back is with whom has asked for it
    turnFor: (answer) => (own !== undefined && answer === PRESSES.again ? by : turn),
    fills,
    ...(own && { more: partsForRecords(columns) ?? [] }),
  });
  return {
    flows: { [flow]: { name: names.flow, drawing } },
    boards: {
      [check]: { name: names.check, form },
      [progress]: { name: names.progress, form: boardForProgress(table, { columns, check }) },
    },
  };
}
