/** What a press on a button does: it goes through its flow, which adds rows to the DB, or changes the one that is open on the board. */
import { workflowOf, type StepData } from 'meguri/preact';

import { pathOf, rulesOfFlow } from './flow';
import { fitted, saidOf, setsIn, writtenFor, type Said } from './sets';
import type { Fresh, Row, Values } from './store';
import { askedOf, valueOf, type Field, type Library, type Table } from './tables';
import type { Flow } from './useKept';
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
  { table, data, before }: { table: Table; data: StepData; before: Row | undefined },
  said: readonly Said[],
  { by, library }: { by: string | undefined; library: Library },
): Values {
  const sets = setsIn(data);
  const own = askedOf(table).map((column): [string, string] => {
    const { id, title, first } = column;
    const set = sets[id];
    if (set !== undefined) return [id, writtenFor(column, set, { said, user: by, library })];
    const found = saidOf(
      before === undefined ? said : said.filter(({ isAsked }) => isAsked),
      title,
    );
    const old = before === undefined ? first : (before.values[id] ?? '');
    return [id, found === undefined ? old : fitted(column, found, library)];
  });
  return { ...before?.values, ...Object.fromEntries(own) };
}

const refused = (text: string): Refused => ({ wrong: {}, text });
/** Nothing is written unless all of it can be. */
export function pressed(
  { by, flow: id, fields, values, open }: Pressed,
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
  const said = saidWith({ fields, values, open }, library);
  const steps = pathOf(way, said).flatMap(({ kind, data }) => {
    const table = tables.find((one) => one.id === data['table']);
    return table === undefined || (kind !== 'save' && kind !== 'update')
      ? []
      : [{ table, data, isNew: kind === 'save' }];
  });
  const lost = steps.find(({ table, isNew }) => !isNew && table.id !== open?.table.id);
  if (lost !== undefined)
    return refused(
      say(
        `This changes a row of ${lost.table.title}. Open one of them on this board first.`,
        `「${lost.table.title}」のデータを変えるボタンです。先に、一覧からデータを開いてください。`,
      ),
    );
  // One change comes on top of the other
  const { fresh, row, wrongs } = steps.reduce<{
    fresh: readonly Fresh[];
    row: Row | undefined;
    wrongs: readonly { readonly table: Table; readonly wrong: Values }[];
  }>(
    (all, { table, data, isNew }) => {
      const before = isNew ? undefined : (all.row ?? open?.row);
      const own = valuesFor({ table, data, before }, said, { by, library });
      return {
        fresh: isNew ? [...all.fresh, { table: table.id, values: own, by }] : all.fresh,
        row: before === undefined ? all.row : { ...before, values: own, by },
        wrongs: [...all.wrongs, { table, wrong: library.wrongIn(table, own, before?.id) }],
      };
    },
    { fresh: [], row: undefined, wrongs: [] },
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
