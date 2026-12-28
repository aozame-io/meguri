/** The boards for approvals, which are boards like any others, and all that belongs to them. */
import type { Diagram, StepData } from 'meguri/preact';

import { flowsFor, homeOf, STATES, type Columns, type Way } from './approvals';
import { asideIn, boardOf, BUTTON } from './form';
import { PRESSER } from './sets';
import type { Table } from './tables';
import { say } from './words';

type FlowIds = { readonly approve: string; readonly back: string; readonly again: string };
const button = (id: string, text: string, data: StepData) => ({
  id,
  kind: BUTTON,
  text,
  data,
  span: 1,
});
/** The board on which a row is approved or sent back. Its buttons are there for whom it is assigned to. */
function boardForApproval(
  { fields }: Table,
  { columns, flows }: { columns: Columns; flows: FlowIds },
): Diagram {
  const titleOf = (column: string): string => fields.find(({ id }) => id === column)?.title ?? '';
  const [state, turn] = [titleOf(columns.state), titleOf(columns.turn)];
  const whileIn = (is: string): StepData => ({
    when: turn,
    whenIs: PRESSER,
    whenAlso: state,
    whenAlsoIs: is,
  });
  return boardOf(
    [
      ...fields
        .filter(({ isNumbered }) => !isNumbered)
        .map(({ id, title, asks, refers }) => ({
          id,
          kind: asks === 'row' ? 'choice' : asks,
          text: title,
          data: {
            ...(refers !== undefined && { table: refers.table }),
            // The rest is only looked at
            ...(id === columns.comment && { fills: 'true' }),
          },
          span: asks === 'long' ? 2 : 1,
        })),
      button('approve', say('Approve', '承認する'), {
        flow: flows.approve,
        ...whileIn(STATES.waits),
      }),
      button('back', say('Send back', '差し戻す'), { flow: flows.back, ...whileIn(STATES.waits) }),
      button('again', say('Ask again', 'もう一度申請する'), {
        flow: flows.again,
        ...whileIn(STATES.back),
      }),
    ],
    2,
  );
}
/** The board on which it is seen how far all of them are. */
const boardForProgress = (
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
/** What the flows of a table and its board are called. */
const namesFor = (title: string) => ({
  ask: say(`${title}: ask`, `${title}：申請する`),
  approve: say(`${title}: approve`, `${title}：承認する`),
  back: say(`${title}: send back`, `${title}：差し戻す`),
  again: say(`${title}: ask again`, `${title}：もう一度申請する`),
  check: say(`Approve: ${title}`, `${title}の承認`),
  progress: say(`Progress: ${title}`, `${title}の進み具合`),
});

type Ids = FlowIds & { readonly check: string; readonly progress: string };
export const newIds = (): Ids => ({
  approve: crypto.randomUUID(),
  back: crypto.randomUUID(),
  again: crypto.randomUUID(),
  check: crypto.randomUUID(),
  progress: crypto.randomUUID(),
});
/** The flows and the boards for one table, by their ids, and the flow with which each of the ways begins. */
export function approvalFor(
  table: Table,
  { columns, ways, ids }: { columns: Columns; ways: readonly Way[]; ids: Ids },
) {
  const names = namesFor(table.title);
  const { asks, approve, back, again } = flowsFor(homeOf(table, columns), ways);
  return {
    names,
    asks,
    flows: {
      [ids.approve]: { name: names.approve, drawing: approve },
      [ids.back]: { name: names.back, drawing: back },
      [ids.again]: { name: names.again, drawing: again },
    },
    boards: {
      [ids.check]: { name: names.check, form: boardForApproval(table, { columns, flows: ids }) },
      [ids.progress]: {
        name: names.progress,
        form: boardForProgress(table, { columns, check: ids.check }),
      },
    },
  };
}
