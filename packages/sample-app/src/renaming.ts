/** Flows and boards that went by a name go by the number of a row, once that name is in a table of its own. */
import {
  readDiagram,
  workflowOf,
  writeDiagram,
  type FormField,
  type StepData,
  type Workflow,
} from 'meguri/preact';

import { drawn, writes } from './flow';
import { boardOf, isFromTable, partsOf } from './form';
import type { Names } from './normal';
import type { Part } from './seedBoards';
import { setsIn, withSets } from './sets';
import type { Design, Row, Rows } from './store';

/** What a flow does, however its steps are called and wherever they stand. */
export function shapeOf({ steps, lines }: Workflow): string {
  const known: string[] = [];
  const told = (id: string | undefined): unknown => {
    const step = steps.find((one) => one.id === id);
    if (step === undefined) return null;
    if (known.includes(step.id)) return known.indexOf(step.id);
    known.push(step.id);
    const { table = '', field = '', over = '', how = '', is = '' } = step.data;
    const sets = Object.entries(setsIn(step.data)).toSorted(([a], [b]) => a.localeCompare(b));
    const next = lines
      .filter(({ from }) => from === step.id)
      .toSorted((a, b) => a.text.localeCompare(b.text))
      .map(({ text, to }) => [text, told(to)]);
    return [step.kind, table, sets, field, over, how, is, next];
  };
  return JSON.stringify([told(steps.find(({ kind }) => kind === 'request')?.id), known.length]);
}

export type Ids = ReadonlyMap<string, string>;
/** The numbers of the names that stand in a column, by the id of that. */
export type Known = Readonly<Record<string, Ids>>;
/** What the parts of a board pick rows by: a name there becomes its number. */
function picked(data: StepData, known: Known): StepData {
  const { where = '', is = '', also = '', alsoIs = '' } = data;
  const own = (column: string, name: string): string => known[column]?.get(name) ?? name;
  return {
    ...data,
    ...(where !== '' && { is: own(where, is) }),
    ...(also !== '' && { alsoIs: own(also, alsoIs) }),
  };
}
const written = (data: StepData, known: Known): StepData => ({
  ...data,
  ...withSets(
    Object.fromEntries(
      Object.entries(setsIn(data)).map(([column, set]) => [column, known[column]?.get(set) ?? set]),
    ),
  ),
});
type Drawn = { readonly id: string; readonly way: Workflow };
type Shown = { readonly id: string; readonly parts: readonly FormField[] };
export const flowsOf = (design: Design): Promise<Drawn[]> =>
  Promise.all(
    Object.entries(design.flows).map(async ([id, { drawing }]) => {
      const read = await readDiagram(drawing);
      return { id, way: workflowOf(read) };
    }),
  );
const boardsOf = (design: Design): Promise<Shown[]> =>
  Promise.all(
    Object.entries(design.boards).map(async ([id, { form }]) => {
      const read = await readDiagram(form);
      return { id, parts: partsOf(read) };
    }),
  );
export const waysOf = async (design: Design): Promise<Workflow[]> => {
  const flows = await flowsOf(design);
  return flows.map(({ way }) => way);
};
/** All that names one of the values goes by its number. `change` says what else becomes of the parts of a board. */
export async function renamed(
  design: Design,
  known: Known,
  change: (shown: Shown) => readonly Part[] = ({ parts }) => parts,
): Promise<Design> {
  const [flows, boards] = await Promise.all([flowsOf(design), boardsOf(design)]);
  const isMeant = (data: StepData): boolean =>
    [...Object.keys(setsIn(data)), data['where'] ?? '', data['also'] ?? ''].some((column) =>
      Object.hasOwn(known, column),
    );
  const nextFlows = flows.flatMap(({ id, way }) => {
    const { [id]: old } = design.flows;
    if (old === undefined || !way.steps.some(({ kind, data }) => writes({ kind }) && isMeant(data)))
      return [];
    const steps = way.steps.map((step) =>
      writes(step) && isMeant(step.data) ? { ...step, data: written(step.data, known) } : step,
    );
    return [[id, { ...old, drawing: writeDiagram(drawn({ ...way, steps })) }] as const];
  });
  const nextBoards = boards.flatMap((shown) => {
    const { [shown.id]: old } = design.boards;
    if (old === undefined) return [];
    const now = shown.parts.map((part) =>
      isFromTable(part) && isMeant(part.data) ? { ...part, data: picked(part.data, known) } : part,
    );
    const next = change({ ...shown, parts: now });
    const isSame =
      next.length === shown.parts.length && next.every((part, i) => part === shown.parts[i]);
    return isSame ? [] : [[shown.id, { ...old, form: writeDiagram(boardOf(next)) }] as const];
  });
  return {
    ...design,
    flows: { ...design.flows, ...Object.fromEntries(nextFlows) },
    boards: { ...design.boards, ...Object.fromEntries(nextBoards) },
  };
}

/** The names that stand in a column, and those that flows write in it. */
export const namesOf = (
  rows: readonly Row[],
  column: string,
  ways: readonly Workflow[],
): string[] =>
  [
    ...rows.map(({ values }) => values[column] ?? ''),
    ...ways.flatMap(({ steps }) => steps.map(({ data }) => setsIn(data)[column] ?? '')),
  ].filter((name) => name.trim() !== '' && !name.startsWith('@'));
/** The rows with those that are missing, and the numbers of all. */
export function numbered(rows: Rows, { table, ids, fresh }: Names) {
  const { [table]: old = [] } = rows;
  const highest = Math.max(0, ...old.map(({ id }) => Number(id)));
  const made = fresh.map(({ values }, i): Row => ({ id: String(highest + i + 1), values }));
  const all: Ids = new Map([
    ...ids,
    ...made.map(({ id, values }) => [Object.values(values)[0] ?? '', id] as const),
  ]);
  return { ids: all, rows: { ...rows, [table]: [...old, ...made] } };
}
export const withNumbers = (rows: readonly Row[], known: Known, gone?: string): Row[] =>
  rows.map((row) => ({
    ...row,
    values: Object.fromEntries(
      Object.entries(row.values)
        .filter(([column]) => column !== gone)
        .map(([column, value]) => [
          column,
          known[column] === undefined ? value : (known[column].get(value) ?? ''),
        ]),
    ),
  }));
