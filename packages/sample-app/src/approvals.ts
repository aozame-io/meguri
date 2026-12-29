/**
 * An approval is nothing of its own here: it is a table with two columns, and one flow that writes in them and waits for a button. This
 * makes that flow out of who approves one after another.
 */
import type { Diagram, StepData } from 'meguri/preact';

import { withField } from './design';
import { EMPTY, FIELD, PRESSER, TODAY, withSets, type Sets } from './sets';
import { END, sheet, START } from './sheet';
import { OPEN_ROW, tablesOf, type Table } from './tables';
import { WAIT } from './waits';
import { NO, say, YES } from './words';

/** What the first table for expenses called it before version 9. */
const BY_BEFORE = say('Who', '申請した人');
/** Where somebody approves, in what the flow is made out of. No flow of the app has such a step. */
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

type Standing = Readonly<Record<keyof typeof STATES, string>>;
/** Where each press is noted down: the table, and its columns for the row that it is about, who pressed, what came of it, and when. */
export type Records = Readonly<
  Record<'table' | 'number' | 'of' | 'by' | 'result' | 'comment' | 'at', string>
>;
/** How it is said where the names are in tables of their own. */
type Own = {
  /** The numbers of the states, … */
  readonly states: Standing;
  /** … and those of the titles by their names. Without them the names stand there. */
  readonly titles: ReadonlyMap<string, string>;
  readonly records: Records;
};
export const statesOf = ({ own }: Columns): Standing => own?.states ?? STATES;

/** The columns, by their ids. */
export type Columns = {
  readonly state: string;
  readonly turn: string;
  /** What somebody says who sends it back. Empty where that is in the records. */
  readonly comment: string;
  readonly by: string;
  /** Somebody fills in who asks for it. Without that it is who presses the button. */
  readonly isAsked: boolean;
  /** Without it all is written in the row itself, as it was before version 12. */
  readonly own?: Own;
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
/** The buttons for which such a flow waits. */
export const PRESSES = {
  approve: say('Approve', '承認する'),
  back: say('Send back', '差し戻す'),
  again: say('Ask again', 'もう一度申請する'),
} as const;
const nextIn = (way: Way, from: string, text?: string): StepOf | undefined => {
  const line = way.lines.find((one) => one.from === from && (text ?? one.text) === one.text);
  return way.steps.find((one) => one.id === line?.to);
};
const begun = (way: Way): StepOf | undefined => way.steps.find(({ kind }) => kind === 'request');
type Start = { readonly text?: string; readonly way: Way };

/** One flow for a table, from the button that asks for something until the last one has approved it. It can begin with several buttons. */
export function flowForApproval(
  { id: table, fields }: Table,
  columns: Columns,
  starts: readonly Start[],
): Diagram {
  const on = sheet();
  /** What is drawn already: several ways lead there. */
  const known = new Map<string, string>();
  const once = (key: string, make: () => string, go: (id: string) => void): string => {
    const there = known.get(key);
    if (there !== undefined) return there;
    const id = make();
    // The way on may lead back to here
    known.set(key, id);
    go(id);
    return id;
  };
  const step = (kind: string, sets: Sets) => () => on.add(kind, { table, ...withSets(sets) });
  const { state, turn, by, isAsked, own } = columns;
  const { waits, back, done } = statesOf(columns);
  /** The press is noted down before it goes on. */
  const noted = (key: string, result: string, next: () => string): string =>
    own === undefined
      ? next()
      : once(
          `noted ${key}`,
          () =>
            on.add('save', {
              table: own.records.table,
              ...withSets({
                [own.records.of]: OPEN_ROW,
                [own.records.by]: PRESSER,
                [own.records.result]: result,
                [own.records.at]: TODAY,
              }),
            }),
          (made) => {
            on.join(made, next());
          },
        );
  const isThrough = (): string =>
    once('done', step('update', { [state]: done, [turn]: EMPTY }), (id) => {
      on.join(id, END);
    });
  const isBack = (): string =>
    once(
      'back',
      step(WAIT, {
        [state]: back,
        // Who asked for it is in the row already
        [turn]:
          own === undefined
            ? `${FIELD}${fields.find((field) => field.id === by)?.title ?? ''}`
            : EMPTY,
      }),
      (id) => {
        const [first] = starts;
        if (first !== undefined) on.join(id, go(first.way, begun(first.way)), PRESSES.again);
      },
    );
  /** `after` is who has just approved it: nobody does so twice. */
  const go = (way: Way, next: StepOf | undefined, after = ''): string => {
    if (next === undefined || next.kind === 'end') return isThrough();
    const { id, kind, data = NO_DATA } = next;
    const { approver = '' } = data;
    const isDrawn =
      kind === 'request' ||
      (kind === APPROVAL && approver === after) ||
      (kind === 'save' && data['table'] === table);
    if (isDrawn) return go(way, nextIn(way, id), after);
    if (kind === APPROVAL)
      return once(
        `wait ${approver}`,
        step(WAIT, {
          [state]: waits,
          [turn]: own?.titles.get(approver) ?? approver,
        }),
        (made) => {
          const goOn = (): string => go(way, nextIn(way, id), approver);
          on.join(made, noted(approver, done, goOn), PRESSES.approve);
          on.join(made, noted('', back, isBack), PRESSES.back);
        },
      );
    const key = `${String(starts.findIndex((one) => one.way === way))} ${id} ${after}`;
    return once(
      key,
      () => on.add(kind, data),
      (made) => {
        if (kind === 'condition') {
          [YES, NO].forEach((answer) => {
            on.join(made, go(way, nextIn(way, id, answer), after), answer);
          });
        } else {
          on.join(made, go(way, nextIn(way, id), after));
        }
      },
    );
  };
  starts.forEach(({ text, way }) => {
    const saved = step('save', isAsked ? {} : { [by]: PRESSER })();
    on.join(START, saved, text);
    on.join(saved, go(way, begun(way)));
  });
  return on.drawn();
}
