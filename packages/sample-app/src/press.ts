/** What a press on a button does: it goes through its flow, which adds rows to the DB, or changes the one that is open on the board. */
import { workflowOf, type StepData } from 'meguri/preact';

import { pathOf } from './flow';
import { rulesOfFlow } from './flowRules';
import { fitted, saidOf, setsIn, writtenFor, type Said } from './sets';
import type { Fresh, Row, Values } from './store';
import { askedOf, valueOf, type Field, type Library, type Table } from './tables';
import type { Flow } from './useKept';
import { goingFrom, WAIT } from './waits';
import { say } from './words';

/** The row that a board is opened on. */
type InTable = { readonly table: Table; readonly row: Row };
export type OpenRow = InTable & {
  /** What is seen of it, if it was opened from a view, which has more to show. */
  readonly seen?: InTable;
};
export type Written = {
  readonly fresh: readonly Fresh[];
  /** Rows that were there, as they are now. */
  readonly put: readonly { readonly table: string; readonly row: Row }[];
};
/** What is not right yet: by the ids of the fields, and what is no matter of one of them. */
type Refused = { readonly wrong: Values; readonly text: string | undefined };
type Known = { readonly tables: readonly Table[]; readonly library: Library };
type Pressed = {
  /** Who presses it, by name. */
  readonly by: string | undefined;
  readonly flow: string;
  /** What the flow calls the button. Without that it begins. */
  readonly answer?: string | undefined;
  /** What can be filled in there, and what is. */
  readonly fields: readonly Field[];
  readonly values: Values;
  readonly open: OpenRow | undefined;
};

/** What is filled in comes before what is in the row that is open. */
export const saidWith = (
  { fields, values, open }: Pick<Pressed, 'fields' | 'values' | 'open'>,
  library: Library,
): Said[] => {
  const told = (field: Field, value: string, isAsked: boolean): Said => ({
    title: field.title,
    value,
    text: value === '' ? '' : library.says(field, value),
    table: field.refers?.table,
    isAsked,
  });
  const shown = open?.seen ?? open;
  return [
    ...fields.map((field) => told(field, values[field.id] ?? '', true)),
    ...(shown?.table.fields.map((field) => told(field, valueOf(shown.row, field), false)) ?? []),
  ];
};
/** Each column has what the flow sets, or what stands in the field of the same name, or else what it had. */
function valuesFor(
  {
    table,
    data,
    before,
    isMade,
  }: {
    table: Table;
    data: StepData;
    before: Row | undefined;
    /** The flow has just made it, and what was filled in is in it already. */
    isMade: boolean;
  },
  said: readonly Said[],
  { by, library, open }: { by: string | undefined; library: Library; open: OpenRow | undefined },
): Values {
  const sets = setsIn(data);
  const own = askedOf(table).map((column): [string, string] => {
    const { id, title, first } = column;
    const set = sets[id];
    if (set !== undefined) return [id, writtenFor(column, set, { said, user: by, library, open })];
    const typed = before === undefined ? said : said.filter(({ isAsked }) => isAsked);
    const found = isMade ? undefined : saidOf(typed, title);
    const old = before === undefined ? first : (before.values[id] ?? '');
    return [id, found === undefined ? old : fitted(column, found, library)];
  });
  return { ...before?.values, ...Object.fromEntries(own) };
}

const refused = (text: string): Refused => ({ wrong: {}, text });
/** Nothing is written unless all of it can be. */
export function pressed(
  { by, flow: id, answer = '', fields, values, open }: Pressed,
  flows: Readonly<Record<string, Flow>>,
  { tables, library }: Known,
): Written | Refused {
  const flow = flows[id];
  if (flow === undefined)
    return refused(
      say(
        'No flow is chosen for this button yet. Choose one under “Edit”.',
        'このボタンで始めるフローが、まだ選ばれていません。「編集」で選べます。',
      ),
    );
  const way = workflowOf(flow.drawing);
  const asked = [...fields, ...(open?.table.fields ?? [])];
  const [problem] = rulesOfFlow(asked, tables).check?.(way) ?? [];
  if (problem !== undefined)
    return refused(
      say(
        `The flow “${flow.name}” is not ready yet: ${problem.text}`,
        `フロー「${flow.name}」がまだできていません：${problem.text}`,
      ),
    );
  const from = goingFrom(way, answer, open);
  if (from === undefined)
    return refused(
      say(
        `“${flow.name}” does not wait for “${answer}” here.`,
        `フロー「${flow.name}」は、ここでは「${answer}」を待っていません。`,
      ),
    );
  const said = saidWith({ fields, values, open }, library);
  const steps = pathOf(way, said, { from, answer }).flatMap(({ kind, data }) => {
    const table = tables.find((one) => one.id === data['table']);
    return table === undefined || !(kind === 'save' || kind === 'update' || kind === WAIT)
      ? []
      : [{ table, data, isNew: kind === 'save' }];
  });
  const lost = steps.find(
    ({ table, isNew }, i) =>
      !isNew &&
      table.id !== open?.table.id &&
      !steps.slice(0, i).some((one) => one.isNew && one.table === table),
  );
  if (lost !== undefined)
    return refused(
      say(
        `This changes a row of ${lost.table.title}. Open one of them on this board first.`,
        `「${lost.table.title}」のデータを変えるボタンです。先に、一覧からデータを開いてください。`,
      ),
    );
  // One change comes on top of the other, also on a row that the flow has just made
  const { fresh, row } = steps.reduce<{ fresh: readonly Fresh[]; row: Row | undefined }>(
    (all, { table, data, isNew }) => {
      const at = isNew ? -1 : all.fresh.findLastIndex((one) => one.table === table.id);
      const made = all.fresh[at];
      const there = made === undefined ? (all.row ?? open?.row) : { id: '', values: made.values };
      const before = isNew ? undefined : there;
      const own = valuesFor({ table, data, before, isMade: made !== undefined }, said, {
        by,
        library,
        open,
      });
      const { fresh: rows, row: old } = all;
      if (isNew) return { fresh: [...rows, { table: table.id, values: own, by }], row: old };
      if (made !== undefined) return { fresh: rows.with(at, { ...made, values: own }), row: old };
      return before === undefined ? all : { fresh: rows, row: { ...before, values: own, by } };
    },
    { fresh: [], row: undefined },
  );
  const wrongs = [
    ...fresh.map((one) => ({ of: one.table, values: one.values, id: undefined })),
    ...(row === undefined ? [] : [{ of: open?.table.id, values: row.values, id: row.id }]),
  ].flatMap(({ of, values: own, id: known }) =>
    tables
      .filter((table) => table.id === of)
      .map((table) => ({ table, wrong: library.wrongIn(table, own, known) })),
  );
  const empty = fields
    .filter((field) => field.isRequired && values[field.id] === '')
    .map((field) => [field.id, say('Fill this in.', '入力してください。')] as const);
  const told = wrongs.flatMap(({ table, wrong }) =>
    table.fields.flatMap(({ id: column, title }) => {
      const text = wrong[column];
      return text === undefined
        ? []
        : [{ text, title, field: fields.find((one) => one.title.trim() === title.trim()) }];
    }),
  );
  const placed = told.flatMap(({ field, text }) =>
    field === undefined ? [] : [[field.id, text] as const],
  );
  const wrong = Object.fromEntries([...placed, ...empty]);
  const others = told.filter(({ field }) => field === undefined);
  if (others.length > 0 || Object.keys(wrong).length > 0)
    return {
      wrong,
      text:
        others.length === 0
          ? undefined
          : others
              .map(({ title, text }) => say(`${title}: ${text}`, `${title}：${text}`))
              .join(' '),
    };
  return {
    fresh,
    put: open === undefined || row === undefined ? [] : [{ table: open.table.id, row }],
  };
}
