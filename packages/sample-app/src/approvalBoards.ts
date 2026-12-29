/** The boards for approvals, which are boards like any others, and all that belongs to them. */
import { workflowOf, type Diagram, type Workflow } from 'meguri/preact';

import { flowForApproval, STATES, type Columns } from './approvals';
import { asideIn, boardOf, BUTTON } from './form';
import { PRESSER } from './sets';
import type { Table } from './tables';
import { awaitedIn } from './waits';
import { say } from './words';

/** The board on which a row goes on that waits in a flow: what is in it, and each of the buttons that are waited for. */
export const boardForWaits = (
  { fields }: Table,
  {
    way,
    flow,
    turn,
    fills,
  }: {
    way: Workflow;
    flow: string;
    /** The column that says for whom the buttons are. Without it they are for everybody. */
    turn?: string;
    /** The column that can be filled in there. The rest is only looked at. */
    fills?: string;
  },
): Diagram =>
  boardOf(
    [
      ...fields
        .filter(({ isNumbered }) => !isNumbered)
        .map(({ id, title, asks, refers }) => ({
          id,
          kind: asks === 'row' ? 'choice' : asks,
          text: title,
          data: {
            ...(refers !== undefined && { table: refers.table }),
            ...(id === fills && { fills: 'true' }),
          },
          span: asks === 'long' ? 2 : 1,
        })),
      ...awaitedIn(way).map((answer, i) => ({
        id: `go-${String(i)}`,
        kind: BUTTON,
        text: answer,
        data: {
          flow,
          answer,
          ...(turn !== undefined && {
            when: fields.find(({ id }) => id === turn)?.title ?? '',
            whenIs: PRESSER,
          }),
        },
        span: 1,
      })),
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
  return boardOf(
    [
      ...[STATES.waits, STATES.back, STATES.done].map((state, i) => ({
        id: `count-${String(i)}`,
        kind: 'stat',
        text: state,
        data: { table: id, where: columns.state, is: state },
        span: 1,
      })),
      {
        id: 'waiting',
        kind: 'rows',
        text: STATES.waits,
        data: { ...list, where: columns.state, is: STATES.waits },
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
  const { turn, comment: fills } = columns;
  const form = boardForWaits(table, { way: workflowOf(drawing), flow, turn, fills });
  return {
    flows: { [flow]: { name: names.flow, drawing } },
    boards: {
      [check]: { name: names.check, form },
      [progress]: { name: names.progress, form: boardForProgress(table, { columns, check }) },
    },
  };
}
