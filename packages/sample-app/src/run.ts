/** What a button of a board begins: a run through its flow, which can keep what was filled in as rows of the database. */
import { workflowOf } from 'meguri/preact';

import { progressOf, rulesOfFlow, savesOn } from './flow';
import type { Fresh, Run, Said, Values } from './store';
import { askedOf, type Field, type Library, type Table } from './tables';
import type { Flow } from './useKept';
import { say } from './words';

/** The row that a table gets: each column has what stands in the field of the same name, or else its own value. */
const valuesFor = (table: Table, said: readonly Said[]): Values =>
  Object.fromEntries(
    askedOf(table).map(({ id, title, first }) => [
      id,
      said.find((one) => one.title.trim() === title.trim())?.value ?? first,
    ]),
  );
type Wrong = { readonly title: string; readonly text: string };
function wrongIn(table: Table, said: readonly Said[], library: Library): Wrong[] {
  const wrong = library.wrongIn(table, valuesFor(table, said));
  return table.fields.flatMap(({ id, title }) => {
    const text = wrong[id];
    return text === undefined ? [] : [{ title, text }];
  });
}
type Known = { readonly tables: readonly Table[]; readonly library: Library };
/** Why a run stands still at a step that keeps it. */
export function stuckAt(run: Run, { tables, library }: Known): string | undefined {
  const { at } = progressOf(run);
  if (at?.kind !== 'save') return undefined;
  const table = tables.find(({ id }) => id === at.data['table']);
  return table === undefined
    ? say('The table to keep it in is gone.', '保存先のテーブルがもうありません。')
    : wrongIn(table, run.said, library)
        .map(({ title, text }) => say(`${title}: ${text}`, `${title}：${text}`))
        .join(' ');
}

type Moved = { readonly run: Run; readonly fresh: readonly Fresh[] };
/** As far as it goes by itself: until somebody has to approve, or it cannot be kept. */
export function moved(run: Run, known: Known, fresh: readonly Fresh[] = []): Moved {
  const { at } = progressOf(run);
  const table = known.tables.find(({ id }) => id === at?.data['table']);
  if (at?.kind !== 'save' || table === undefined || stuckAt(run, known) !== '')
    return { run, fresh };
  const next = { ...run, saved: [...run.saved, at.id] };
  const row = { table: table.id, values: valuesFor(table, run.said), by: run.by };
  return moved(next, known, [...fresh, row]);
}

type Pressed = {
  readonly by: string | undefined;
  readonly board: string;
  readonly flow: string;
  readonly fields: readonly Field[];
  readonly values: Values;
  /** The one that was sent back, when it is that which goes on. */
  readonly before: Run | undefined;
};
/** What is not right yet: by the ids of the fields, and what is no matter of one of them. */
type Refused = { readonly wrong: Values; readonly text: string | undefined };
/** What a press on a button leads to. */
export function begun(
  { by, board, flow: id, fields, values, before }: Pressed,
  flows: Readonly<Record<string, Flow>>,
  known: Known,
): Moved | Refused {
  const flow = flows[id];
  if (flow === undefined)
    return {
      wrong: {},
      text: say(
        'No flow is chosen for this button yet. Choose one under “Edit”.',
        'このボタンで始めるフローが、まだ選ばれていません。「編集」で選べます。',
      ),
    };
  const way = workflowOf(flow.drawing);
  const [problem] = rulesOfFlow(fields, known.tables).check?.(way) ?? [];
  if (problem !== undefined)
    return {
      wrong: {},
      text: say(
        `The flow “${flow.name}” is not ready yet: ${problem.text}`,
        `フロー「${flow.name}」がまだできていません：${problem.text}`,
      ),
    };
  const said = fields.map((field): Said => {
    const value = values[field.id] ?? '';
    return { id: field.id, title: field.title, value, text: known.library.says(field, value) };
  });
  const run: Run = {
    id: before?.id ?? crypto.randomUUID(),
    at: before?.at ?? new Date().toISOString(),
    by: by ?? before?.by,
    board,
    flow: id,
    said,
    way,
    approvals: 0,
    saved: before?.saved ?? [],
    isReturned: false,
  };
  const empty = fields
    .filter((field) => field.isRequired && values[field.id] === '')
    .map((field) => [field.id, say('Fill this in.', '入力してください。')] as const);
  // It is told at once what could not be kept later
  const later = savesOn(run)
    .flatMap(({ data }) => known.tables.filter((table) => table.id === data['table']))
    .flatMap((table) => wrongIn(table, said, known.library));
  const placed = later.flatMap(({ title, text }) => {
    const field = fields.find((one) => one.title.trim() === title.trim());
    return field === undefined ? [] : [[field.id, text] as const];
  });
  const wrong = Object.fromEntries([...placed, ...empty]);
  return Object.keys(wrong).length > 0 ? { wrong, text: undefined } : moved(run, known);
}
