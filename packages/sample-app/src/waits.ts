/** Where a flow waits until a button is pressed. A step for that writes in the row, and by these values it is known where a row is: nothing is kept beside the DB. */
import type { StepData, Workflow, WorkflowStep } from 'meguri/preact';

import { EMPTY, setsIn } from './sets';
import type { Row } from './store';
import type { Table } from './tables';

export const WAIT = 'wait';
type InTable = { readonly table: Table; readonly row: Row };

const linesFrom = ({ lines }: Workflow, id: string) =>
  lines.filter(({ from, to }) => from === id && to !== undefined);
const beginOf = ({ steps }: Workflow): WorkflowStep | undefined =>
  steps.find(({ kind }) => kind === 'request');
/** The buttons with which it can begin. With one way only it does not matter how that is called. */
export function startsIn(way: Workflow): string[] {
  const begin = beginOf(way);
  const texts = begin === undefined ? [] : linesFrom(way, begin.id).map(({ text }) => text);
  return texts.length > 1 ? texts : [];
}
/** All buttons that it waits for on its way. */
export const awaitedIn = (way: Workflow): string[] => [
  ...new Set(
    way.steps
      .filter(({ kind }) => kind === WAIT)
      .flatMap(({ id }) => linesFrom(way, id).map(({ text }) => text)),
  ),
];

/** What is always the same while it waits there. */
export const marksOf = (data: StepData): [column: string, value: string][] =>
  Object.entries(setsIn(data)).flatMap(([column, set]) => {
    if (set === EMPTY) return [[column, '']];
    return set.startsWith('@') ? [] : [[column, set]];
  });
/** The step at which the row waits: that of which most is in it. */
export function waitOf({ steps }: Workflow, { table, row }: InTable): WorkflowStep | undefined {
  const fitting = steps
    .filter(({ kind, data }) => kind === WAIT && data['table'] === table.id)
    .map((step) => ({ step, marks: marksOf(step.data) }))
    .filter(
      ({ marks }) =>
        marks.length > 0 && marks.every(([column, value]) => (row.values[column] ?? '') === value),
    );
  return fitting.toSorted((a, b) => b.marks.length - a.marks.length)[0]?.step;
}

/** From where a press on the button goes on: the beginning, or the step at which the open row waits. */
export function goingFrom(
  way: Workflow,
  answer: string,
  open: InTable | undefined,
): WorkflowStep | undefined {
  const at = open === undefined ? undefined : waitOf(way, open);
  if (
    answer !== '' &&
    at !== undefined &&
    linesFrom(way, at.id).some(({ text }) => text === answer)
  )
    return at;
  const starts = startsIn(way);
  const isStart = starts.length === 0 ? answer === '' : starts.includes(answer);
  return isStart ? beginOf(way) : undefined;
}

/** All that can happen after one press: up to the next steps that wait, and with them. */
export function reachedFrom(way: Workflow, id: string, answer?: string): WorkflowStep[] {
  const after = (from: string, text?: string): string[] =>
    linesFrom(way, from)
      .filter((line) => text === undefined || line.text === text)
      .map(({ to = '' }) => to);
  const isWait = (one: string): boolean =>
    way.steps.some((step) => step.id === one && step.kind === WAIT);
  const reached = (ids: readonly string[], known: ReadonlySet<string>): ReadonlySet<string> => {
    const fresh = ids.filter((one) => !known.has(one));
    return fresh.length === 0
      ? known
      : reached(
          fresh.filter((one) => !isWait(one)).flatMap((one) => after(one)),
          new Set([...known, ...fresh]),
        );
  };
  const all = reached(after(id, answer), new Set());
  return way.steps.filter((step) => all.has(step.id));
}
/** The tables of which a row has to be open for a button: it changes one that it has not made itself. */
export function openedFor(way: Workflow, answer: string, tables: readonly Table[]): Table[] {
  const starts = startsIn(way);
  const begin = beginOf(way);
  const of = (ids: ReadonlySet<string | undefined>): Table[] =>
    tables.filter(({ id }) => ids.has(id));
  if (answer !== '' && !starts.includes(answer))
    return of(
      new Set(
        way.steps
          .filter(
            ({ id, kind }) =>
              kind === WAIT && linesFrom(way, id).some(({ text }) => text === answer),
          )
          .map(({ data }) => data['table']),
      ),
    );
  const reached = begin === undefined ? [] : reachedFrom(way, begin.id, answer || undefined);
  const inTables = (kinds: readonly string[]): string[] =>
    reached.filter(({ kind }) => kinds.includes(kind)).map(({ data }) => data['table'] ?? '');
  const made = new Set(inTables(['save']));
  return of(new Set(inTables(['update', WAIT]).filter((id) => !made.has(id))));
}
