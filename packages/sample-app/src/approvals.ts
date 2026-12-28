/**
 * An approval is nothing of its own here: it is a table with two columns, a board on which its rows are opened, and buttons that change
 * these columns. This makes all of that out of a drawing that says who approves one after another.
 */
import type { Diagram, StepData } from 'meguri/preact';

import { withField } from './design';
import { drawn } from './flow';
import { EMPTY, FIELD, PRESSER, withSets, type Sets } from './sets';
import { tablesOf, type Table } from './tables';
import { NO, say, YES } from './words';

/** What the first table for expenses called it before version 9. */
const BY_BEFORE = say('Who', '申請した人');
/** The step of such a drawing at which somebody approves. No flow of the app has it. */
export const APPROVAL = 'approval';
export const TITLES = {
  state: say('State', '状態'),
  turn: say('Assigned to', '担当'),
  by: say('Requested by', '申請した人'),
  comment: say('Comment', 'コメント'),
} as const;
export const STATES = {
  waits: say('Waits for approval', '承認待ち'),
  back: say('Sent back', '差し戻し'),
  done: say('Approved', '承認済み'),
} as const;

/** The columns, by their ids. */
export type Columns = {
  readonly state: string;
  readonly turn: string;
  /** What somebody says who sends it back. */
  readonly comment: string;
  readonly by: string;
  /** Somebody fills in who asks for it. Without that it is who presses the button. */
  readonly isAsked: boolean;
};
/** The database with these columns in the table. One that says already who asks for it is used on. */
export function withColumns(
  database: Diagram,
  table: string,
): { database: Diagram; columns: Columns } {
  const titlesIn = (now: Diagram): string[] =>
    tablesOf(now)
      .find(({ id }) => id === table)
      ?.fields.map(({ title }) => title) ?? [];
  const asked = tablesOf(database)
    .find(({ id }) => id === table)
    ?.fields.find(({ title }) => title === TITLES.by || title === BY_BEFORE);
  const add = (now: Diagram, title: string, kind = 'text') =>
    withField(now, {
      table,
      kind,
      title: titlesIn(now).includes(title) ? `${title} 2` : title,
    });
  const by = asked === undefined ? add(database, TITLES.by) : { database, id: asked.id };
  const state = add(by.database, TITLES.state);
  const turn = add(state.database, TITLES.turn);
  const comment = add(turn.database, TITLES.comment, 'long');
  return {
    database: comment.database,
    columns: {
      state: state.id,
      turn: turn.id,
      comment: comment.id,
      by: by.id,
      isAsked: asked !== undefined,
    },
  };
}

/** A way through such a drawing. */
export type Way = {
  readonly steps: readonly {
    readonly id: string;
    readonly kind: string;
    readonly data?: StepData;
  }[];
  readonly lines: readonly {
    readonly from: string | undefined;
    readonly to: string | undefined;
    readonly text?: string;
  }[];
};
type StepOf = Way['steps'][number];
const NO_DATA: StepData = {};
type Step = { readonly id: string; readonly kind: string; readonly data?: StepData };
type Line = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly text?: string;
};
const END = 'done';
/** A drawing that grows, step by step. */
function sheet() {
  const steps: Step[] = [{ id: 'start', kind: 'request' }];
  const lines: Line[] = [];
  return {
    add(kind: string, data: StepData): string {
      const id = `${kind}-${String(steps.length)}`;
      steps.push({ id, kind, data });
      return id;
    },
    join(from: string, to: string, text?: string): string {
      lines.push({
        id: `line-${String(lines.length)}`,
        from,
        to,
        ...(text !== undefined && { text }),
      });
      return from;
    },
    drawn: (): Diagram => drawn({ steps: [...steps, { id: END, kind: 'end' }], lines }),
  };
}
type Sheet = ReturnType<typeof sheet>;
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

/** The flows for one table. `ways` are the drawings that lead into it. */
export function flowsFor(home: Home, ways: readonly Way[]) {
  const drawnFrom = (begin: (to: { sheet: Sheet; home: Home }) => string): Diagram => {
    const on = sheet();
    on.join('start', begin({ sheet: on, home }));
    return on.drawn();
  };
  const { table, columns, titles } = home;
  const startOf = (way: Way): StepOf | undefined =>
    way.steps.find(({ kind }) => kind === 'request');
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

export const homeOf = ({ id, fields }: Table, columns: Columns): Home => ({
  table: id,
  titles: new Map(fields.map((field) => [field.id, field.title])),
  columns,
});
