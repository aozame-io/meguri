/** With version 9 an approval is no step of a flow any more: how something stands, and who has it, are columns of its table. */
import { readDiagram, workflowOf, writeDiagram, type Diagram } from 'meguri/preact';

import { approvalFor, newIds } from './approvalBoards';
import { APPROVAL, STATES, withColumns, type Columns, type Way } from './approvals';
import { drawn, pathOf } from './flow';
import type { OldRun } from './oldRuns';
import type { Design, Row, Rows } from './store';
import { askedOf, tablesOf, type Table } from './tables';
import { withoutSent, type Kept } from './upgradeParts';
import { say } from './words';
import { asDrawings, asForms } from './written';

type Flow = { readonly id: string; readonly name: string; readonly way: Way };
type State = { readonly database: Diagram; readonly rows: Rows };

const isApproved = ({ way }: Flow): boolean => way.steps.some(({ kind }) => kind === APPROVAL);
/** Where nothing is kept there is no row that could wait, and whoever approves has nothing to look at. */
function withoutApprovals({ steps, lines }: Way): Way {
  const gone = new Set(steps.filter(({ kind }) => kind === APPROVAL).map(({ id }) => id));
  const after = (id: string | undefined, passed: readonly string[] = []): string | undefined =>
    id === undefined || !gone.has(id) || passed.includes(id)
      ? id
      : after(lines.find(({ from }) => from === id)?.to, [...passed, id]);
  return {
    steps: steps.filter(({ id }) => !gone.has(id)),
    lines: lines
      .filter(({ from }) => from === undefined || !gone.has(from))
      .map(({ from, to, text = '' }) => ({ from, to: after(to), text })),
  };
}
/** What was still on its way, as a row of the table. */
function rowOf(
  { said, way, by, approvals, isReturned }: OldRun,
  { number, table }: { number: number; table: Table },
  { state, turn, by: asker, isAsked }: Columns,
): Row {
  const all = said.map((one) => ({ ...one, table: undefined, isAsked: true }));
  const next = pathOf(way, all).filter(({ kind }) => kind === APPROVAL)[approvals];
  const own = askedOf(table).map(({ id, title, asks }) => {
    const found = said.find((one) => one.title.trim() === title.trim());
    // A name that was chosen from a table is a number there
    return [id, (asks === 'text' ? found?.text : found?.value) ?? ''] as const;
  });
  return {
    id: String(number),
    by,
    values: {
      ...Object.fromEntries(own),
      ...(!isAsked && { [asker]: by ?? '' }),
      [state]: isReturned ? STATES.back : next === undefined ? STATES.done : STATES.waits,
      [turn]: isReturned ? (by ?? '') : (next?.data['approver'] ?? ''),
    },
  };
}
/** One table with all that its flows had to say. */
function withState(
  before: State,
  { table, flows, runs }: { table: string; flows: readonly Flow[]; runs: readonly OldRun[] },
) {
  const { database, columns } = withColumns(before.database, table);
  const own = tablesOf(database).find(({ id }) => id === table);
  if (own === undefined) throw new Error('the table is gone');
  const ids = newIds();
  const made = approvalFor(own, { columns, ways: flows.map(({ way }) => way), ids });
  const { [table]: old = [] } = before.rows;
  const highest = Math.max(0, ...old.map(({ id }) => Number(id)));
  const isSaved = ({ way, saved }: OldRun): boolean =>
    way.steps.some(({ id, data }) => saved.includes(id) && data['table'] === table);
  const waiting = runs
    .filter((run) => flows.some(({ id }) => id === run.flow) && !isSaved(run))
    .map((run, i) => rowOf(run, { number: highest + i + 1, table: own }, columns));
  const done = old.map(({ id, by, values }): Row => {
    const now = new Map([...Object.entries(values), [columns.state, STATES.done] as const]);
    return { id, by, values: Object.fromEntries(now) };
  });
  const home: Kept = {
    table: own,
    turn: columns.turn,
    by: columns.by,
    state: columns.state,
    check: ids.check,
  };
  return {
    now: { database, rows: { ...before.rows, [table]: [...done, ...waiting] } },
    flows: {
      ...Object.fromEntries(
        flows.map(({ id, name }, i) => {
          const [first] = made.asks;
          const drawing = made.asks[i] ?? first;
          if (drawing === undefined) throw new Error('there is no flow');
          return [id, { name: say(`${name}: ask`, `${name}：申請する`), drawing }];
        }),
      ),
      ...made.flows,
    },
    boards: made.boards,
    homes: flows.map(({ id }) => [id, home] as const),
  };
}

export async function withApprovalsInTables(
  design: Design,
  before: State,
  runs: readonly OldRun[],
): Promise<State & { readonly design: Design }> {
  const all = await Promise.all(
    Object.entries(design.flows).map(async ([id, { name, drawing }]): Promise<Flow> => ({
      id,
      name,
      way: workflowOf(await readDiagram(drawing)),
    })),
  );
  const tables = tablesOf(before.database);
  const homeOf = ({ way }: Flow): Table | undefined =>
    way.steps
      .filter(({ kind }) => kind === 'save')
      .flatMap(({ data }) => tables.find(({ id }) => id === data?.['table']) ?? [])[0];
  const groups = Map.groupBy(all.filter(isApproved), (flow) => homeOf(flow)?.id);
  const made = [...groups].reduce<{
    now: State;
    parts: readonly ReturnType<typeof withState>[];
  }>(
    ({ now, parts }, [table, flows]) => {
      if (table === undefined) return { now, parts };
      const next = withState(now, { table, flows, runs });
      return { now: next.now, parts: [...parts, next] };
    },
    { now: before, parts: [] },
  );
  const homes = new Map<string, Kept>([
    ...all
      .filter((flow) => !isApproved(flow))
      .flatMap((flow) => {
        const table = homeOf(flow);
        return table === undefined ? [] : [[flow.id, { table }] as const];
      }),
    ...made.parts.flatMap((part) => part.homes),
  ]);
  const boards = await Promise.all(
    Object.entries(design.boards).map(async ([id, board]) => {
      const form = await withoutSent(board.form, homes);
      return [id, { ...board, form }] as const;
    }),
  );
  const plain = (groups.get(undefined) ?? []).map(
    ({ id, name, way }) =>
      [id, { name, drawing: writeDiagram(drawn(withoutApprovals(way))) }] as const,
  );
  return {
    ...made.now,
    design: {
      ...design,
      boards: Object.fromEntries([
        ...boards,
        ...made.parts.flatMap((part) => Object.entries(asForms(part.boards))),
      ]),
      flows: Object.fromEntries([
        ...Object.entries(design.flows),
        ...plain,
        ...made.parts.flatMap((part) => Object.entries(asDrawings(part.flows))),
      ]),
    },
  };
}
