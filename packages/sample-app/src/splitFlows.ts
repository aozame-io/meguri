/** How approvals were made with version 9: a flow for each of the buttons. upgradeFlows.ts makes one out of them. */
import type { Diagram, StepData } from 'meguri/preact';

import { boardForProgress, namesFor } from './approvalBoards';
import { APPROVAL, STATES, type Columns, type Way } from './approvals';
import { boardOf, BUTTON } from './form';
import { EMPTY, FIELD, PRESSER, withSets, type Sets } from './sets';
import { END, sheet, type Sheet } from './sheet';
import type { Table } from './tables';
import { NO, say, YES } from './words';

type StepOf = Way['steps'][number];
const NO_DATA: StepData = {};
type Home = {
  readonly table: string;
  readonly titles: ReadonlyMap<string, string>;
  readonly columns: Columns;
};
type Going = {
  readonly way: Way;
  /** Whether the row is a new one, or that which is open. */
  readonly isNew: boolean;
  /** It is written already, and what comes now is only what else there is. */
  readonly isKept?: boolean;
  /** Who has just approved it. */
  readonly after?: string;
};

/** The way on from a step, until somebody has to approve or the row is through. Returns the id of its first step. */
function goingOn(to: { sheet: Sheet; home: Home }, going: Going, step: StepOf | undefined): string {
  const { sheet: on, home } = to;
  const { way, isNew, isKept = false, after } = going;
  const { table, columns } = home;
  const nextOf = (id: string, text?: string): StepOf | undefined => {
    const line = way.lines.find((one) => one.from === id && (text ?? one.text) === one.text);
    return way.steps.find((one) => one.id === line?.to);
  };
  const go = (next: StepOf | undefined, now = going): string => goingOn(to, now, next);
  const write = (state: string, turn: string): string => {
    const sets: Sets = {
      [columns.state]: state,
      [columns.turn]: turn,
      ...(isNew && !columns.isAsked && { [columns.by]: PRESSER }),
    };
    return on.add(isNew ? 'save' : 'update', { table, ...withSets(sets) });
  };
  if (step === undefined || step.kind === 'end')
    // What was approved all the way is through, also where the drawing keeps it nowhere
    return isKept ? END : on.join(write(STATES.done, EMPTY), END);
  const { id, kind, data = NO_DATA } = step;
  if (kind === APPROVAL) {
    const { approver = '' } = data;
    return isKept || approver === after
      ? go(nextOf(id))
      : on.join(write(STATES.waits, approver), END);
  }
  if (kind === 'condition') {
    const made = on.add(kind, data);
    on.join(made, go(nextOf(id, YES)), YES);
    on.join(made, go(nextOf(id, NO)), NO);
    return made;
  }
  const isHome = kind === 'save' && data['table'] === table;
  const next = nextOf(id);
  if (isHome)
    return isKept
      ? go(next)
      : on.join(write(STATES.done, EMPTY), go(next, { ...going, isKept: true }));
  if (kind === 'request') return go(next);
  const made = on.add(kind, data);
  return on.join(made, go(next));
}

const startOf = (way: Way): StepOf | undefined => way.steps.find(({ kind }) => kind === 'request');
/** The flows for one table. `ways` are the drawings that lead into it. */
function flowsFor(home: Home, ways: readonly Way[]) {
  const drawnFrom = (begin: (to: { sheet: Sheet; home: Home }) => string): Diagram => {
    const on = sheet();
    on.join('start', begin({ sheet: on, home }));
    return on.drawn();
  };
  const { table, columns, titles } = home;
  const approvals = ways.flatMap((way) =>
    way.steps
      .filter(({ kind }) => kind === APPROVAL)
      .map((step) => ({ way, step, who: step.data?.['approver'] ?? '' })),
  );
  const each = approvals.filter(
    ({ who }, i) => approvals.findIndex((one) => one.who === who) === i,
  );
  const nextTo = ({ way, step }: (typeof each)[number]): StepOf | undefined =>
    way.steps.find(({ id }) => id === way.lines.find(({ from }) => from === step.id)?.to);
  const [first] = ways;
  return {
    /** What each of the buttons begins that ask for it. */
    asks: ways.map((way) => drawnFrom((to) => goingOn(to, { way, isNew: true }, startOf(way)))),
    /** It goes on by whom it is assigned to. */
    approve: drawnFrom(
      (to) =>
        each.reduceRight<string | undefined>((others, one) => {
          const own = goingOn(to, { way: one.way, isNew: false, after: one.who }, nextTo(one));
          if (others === undefined) return own;
          const made = to.sheet.add('condition', {
            field: titles.get(columns.turn) ?? '',
            how: 'is',
            is: one.who,
          });
          to.sheet.join(made, own, YES);
          to.sheet.join(made, others, NO);
          return made;
        }, undefined) ?? END,
    ),
    back: drawnFrom((to) =>
      to.sheet.join(
        to.sheet.add('update', {
          table,
          ...withSets({
            [columns.state]: STATES.back,
            [columns.turn]: `${FIELD}${titles.get(columns.by) ?? ''}`,
          }),
        }),
        END,
      ),
    ),
    again: drawnFrom((to) =>
      first === undefined ? END : goingOn(to, { way: first, isNew: false }, startOf(first)),
    ),
  };
}

const homeOf = ({ id, fields }: Table, columns: Columns): Home => ({
  table: id,
  titles: new Map(fields.map((field) => [field.id, field.title])),
  columns,
});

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

type Ids = FlowIds & { readonly check: string; readonly progress: string };
export const newIds = (): Ids => ({
  approve: crypto.randomUUID(),
  back: crypto.randomUUID(),
  again: crypto.randomUUID(),
  check: crypto.randomUUID(),
  progress: crypto.randomUUID(),
});
/** The flows and the boards for one table, by their ids, and the flow with which each of the ways begins. */
export function splitFor(
  table: Table,
  { columns, ways, ids }: { columns: Columns; ways: readonly Way[]; ids: Ids },
) {
  const { title } = table;
  const names = namesFor(title);
  const { asks, approve, back, again } = flowsFor(homeOf(table, columns), ways);
  return {
    asks,
    flows: {
      [ids.approve]: { name: say(`${title}: approve`, `${title}：承認する`), drawing: approve },
      [ids.back]: { name: say(`${title}: send back`, `${title}：差し戻す`), drawing: back },
      [ids.again]: {
        name: say(`${title}: ask again`, `${title}：もう一度申請する`),
        drawing: again,
      },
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
