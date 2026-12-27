/** A board lists what was filled in: which answers stand beside each other, in what order, and of which entries. */
import { formOf, type Diagram, type FormField } from 'meguri/react';

import { answersOf, asks, linesOf } from './form';
import type { Entry } from './kept';
import { lang, say } from './words';

export type Board = {
  id: string;
  name: string;
  /** The ids of the parts, from the left to the right. */
  columns: readonly string[];
  sort: { by: string; isDown: boolean };
  /** Only those with this answer to that part. */
  only?: { part: string; is: string } | undefined;
  /** The sum below each column of numbers. */
  sums?: boolean;
};
/** The column for the day on which it was filled in. No part has this id. */
export const DAY_COLUMN = '@day';

export const newBoard = (form: Diagram, name = say('All', '全部')): Board => ({
  id: crypto.randomUUID(),
  name,
  columns: [
    ...formOf(form)
      .fields.filter((field) => asks(field) && field.kind !== 'yes' && field.kind !== 'long')
      .slice(0, 4)
      .map(({ id }) => id),
    DAY_COLUMN,
  ],
  sort: { by: DAY_COLUMN, isDown: true },
});

export type BoardColumn = { id: string; title: string; part?: FormField };
/** All that a board of this form can show. */
export const columnsFor = (form: Diagram): BoardColumn[] => [
  ...formOf(form)
    .fields.filter(asks)
    .map((part) => ({ id: part.id, title: part.text, part })),
  { id: DAY_COLUMN, title: say('Day filled in', '入力した日') },
];
/** Those of the board, without parts that the form has no more. */
export const shownIn = ({ columns }: Board, form: Diagram): BoardColumn[] => {
  const all = new Map(columnsFor(form).map((column) => [column.id, column]));
  return columns.flatMap((id) => all.get(id) ?? []);
};
/** The parts that entries can be picked by. */
export const pickable = (form: Diagram): FormField[] =>
  formOf(form).fields.filter((field) => answersOf(field).length > 0);

/** What a column is sorted by. */
export function valueOf({ part }: BoardColumn, { answers, at }: Entry): string | number {
  if (part === undefined) return new Date(at).toLocaleDateString('sv');
  const answer = answers[part.id] ?? '';
  return ['number', 'scale'].includes(part.kind) && answer !== '' ? Number(answer) : answer;
}

/** The entries of a board, in its order. Those without an answer come last. */
export function entriesOn(
  { only, sort }: Board,
  form: Diagram,
  entries: readonly Entry[],
): Entry[] {
  const by = columnsFor(form).find(({ id }) => id === sort.by);
  const inOrder = (a: Entry, b: Entry): number => {
    // The time of the day too, which the column leaves out
    const [one, other] = by?.part === undefined ? [a.at, b.at] : [valueOf(by, a), valueOf(by, b)];
    if (one === '' || other === '') return Number(one === '') - Number(other === '');
    const order =
      typeof one === 'number' && typeof other === 'number'
        ? one - other
        : String(one).localeCompare(String(other), lang, { numeric: true });
    return sort.isDown ? -order : order;
  };
  return entries
    .filter(({ answers }) => only === undefined || linesOf(answers[only.part]).includes(only.is))
    .toSorted(inOrder);
}
