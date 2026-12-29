/** Until version 11 each button of an approval had a flow of its own. They become one, which waits for these buttons. */
import {
  readDiagram,
  workflowOf,
  writeDiagram,
  type Diagram,
  type FormField,
  type Workflow,
  type WorkflowStep,
} from 'meguri/preact';

import { namesFor } from './approvalBoards';
import { isOver } from './flow';
import { rulesOfFlow } from './flowRules';
import { boardOf, BUTTON, partsOf } from './form';
import { WHENS } from './meant';
import { EMPTY, PRESSER, setsIn, withSets, type Sets } from './sets';
import { END, sheet, START } from './sheet';
import type { Design } from './store';
import type { Table } from './tables';
import { marksOf, WAIT } from './waits';
import { NO, say, YES } from './words';

type Flow = { readonly id: string; readonly name: string; readonly way: Workflow };
/** A flow, what is on the button that begins it, and what has to be in the row for that. */
type Press = Flow & {
  readonly text: string;
  readonly whens: readonly (readonly [string, string])[];
};
type Merged = {
  readonly id: string;
  readonly name: string;
  readonly drawing: Diagram;
  /** What the button of each of the old flows is called in the new one. */
  readonly answers: ReadonlyMap<string, string>;
  /** The titles of the columns by which the new one knows itself where a row is. */
  readonly moved: ReadonlySet<string>;
};
const whensOf = ({ data }: FormField) =>
  WHENS.map(([when, whenIs]) => [data[when] ?? '', data[whenIs] ?? ''] as const).filter(
    ([title]) => title !== '',
  );
const writesTo = ({ steps }: Workflow, kind: string, table: string): boolean =>
  steps.some((step) => step.kind === kind && step.data['table'] === table);
const isFixed = (set: string): boolean => set === EMPTY || !set.startsWith('@');
const textOf = (set: string): string => (set === EMPTY ? '' : set);

function mergedFor(
  table: Table,
  presses: readonly Press[],
  tables: readonly Table[],
): Merged | undefined {
  const asks = presses.filter(
    ({ way }) => writesTo(way, 'save', table.id) && !writesTo(way, 'update', table.id),
  );
  const others = presses.filter(
    ({ way, whens }) =>
      writesTo(way, 'update', table.id) &&
      !way.steps.some(({ kind }) => kind === 'save') &&
      whens.some(([, is]) => is !== PRESSER),
  );
  // What leads nowhere yet stays as somebody left it. What a condition goes by can be put right later too
  const isWhole = ({ way }: Press): boolean =>
    (rulesOfFlow([], tables).check?.(way) ?? []).every(({ on }) => {
      const step = way.steps.find(({ id }) => id === on);
      const next = new Set(way.lines.filter(({ from }) => from === on).map(({ text }) => text));
      return step?.kind === 'condition' && next.has(YES) && next.has(NO);
    });
  const [first] = asks;
  if (first === undefined || others.length === 0) return undefined;
  if (![...asks, ...others].every(isWhole)) return undefined;
  /** The columns that say how something stands. */
  const moving = new Set(
    others.flatMap(({ way }) =>
      way.steps
        .filter(({ kind }) => kind === 'update')
        .flatMap(({ data }) => Object.keys(setsIn(data))),
    ),
  );
  const columnOf = (title: string): string =>
    table.fields.find((field) => field.title.trim() === title.trim())?.id ?? '';
  const taken = new Set<string>();
  const answers = new Map(
    [...asks, ...others].map(({ id, text }): [string, string] => {
      const own = taken.has(text) ? `${text} ${String(taken.size + 1)}` : text;
      taken.add(own);
      return [id, own];
    }),
  );
  const on = sheet();
  const known = new Map<string, string>();
  const used = new Set<string>();
  /** Those that are there while the row says that. What is not known is left to the button. */
  const pressesAt = (at: Sets): readonly Press[] =>
    Object.values(at).some(isFixed)
      ? others.filter(({ whens }) =>
          whens.every(([title, is]) => {
            const { [columnOf(title)]: set } = at;
            if (set === undefined || !isFixed(set)) return true;
            return is === PRESSER ? set !== EMPTY : textOf(set) === is;
          }),
        )
      : [];
  /** `at` is what the row says of itself then, and `open` as much of it as is not written yet. */
  type Now = { readonly at: Sets; readonly open: Sets };
  const rest = ({ at, open }: Now): string => {
    const next = pressesAt(at);
    const sets = next.length > 0 ? at : open;
    if (Object.keys(sets).length === 0) return END;
    const key = JSON.stringify([
      next.length > 0,
      ...Object.entries(sets).toSorted(([a], [b]) => a.localeCompare(b)),
    ]);
    const there = known.get(key);
    if (there !== undefined) return there;
    const id = on.add(next.length > 0 ? WAIT : 'update', { table: table.id, ...withSets(sets) });
    known.set(key, id);
    if (next.length === 0) on.join(id, END);
    next.forEach((press) => {
      used.add(press.id);
      on.join(id, begun(press, { at, open: {} }), answers.get(press.id));
    });
    return id;
  };
  const go = (way: Workflow, step: WorkflowStep | undefined, now: Now): string => {
    if (step === undefined || step.kind === 'end') return rest(now);
    const { id, kind, data } = step;
    const nextOf = (answer?: string): WorkflowStep | undefined => {
      const line = way.lines.find((one) => one.from === id && (answer ?? one.text) === one.text);
      return way.steps.find((one) => one.id === line?.to);
    };
    if (kind === 'request') return go(way, nextOf(), now);
    if (kind === 'condition') {
      const { [columnOf(data['field'] ?? '')]: set } = now.at;
      if (!isOver(data) && set !== undefined && isFixed(set))
        return go(way, nextOf(textOf(set) === data['is'] ? YES : NO), now);
      const made = on.add(kind, data);
      on.join(made, go(way, nextOf(YES), now), YES);
      return on.join(made, go(way, nextOf(NO), now), NO);
    }
    if (data['table'] !== table.id) {
      const made = on.add(kind, data);
      return on.join(made, go(way, nextOf(), now));
    }
    const sets = Object.entries(setsIn(data));
    const own = Object.fromEntries(sets.filter(([column]) => moving.has(column)));
    const next = { at: { ...now.at, ...own }, open: { ...now.open, ...own } };
    if (kind === 'update') return go(way, nextOf(), next);
    const kept = Object.fromEntries(sets.filter(([column]) => !moving.has(column)));
    const made = on.add(kind, { table: table.id, ...withSets(kept) });
    return on.join(made, go(way, nextOf(), next));
  };
  const begun = ({ way }: Press, now: Now): string =>
    go(
      way,
      way.steps.find(({ kind }) => kind === 'request'),
      now,
    );
  asks.forEach((ask) => {
    used.add(ask.id);
    on.join(
      START,
      begun(ask, { at: {}, open: {} }),
      asks.length > 1 ? answers.get(ask.id) : undefined,
    );
  });
  const drawing = on.drawn();
  const waits = workflowOf(drawing).steps.filter(({ kind }) => kind === WAIT);
  if (waits.every(({ data }) => marksOf(data).length === 0)) return undefined;
  const asked = say(': ask', '：申請する');
  return {
    id: first.id,
    name: first.name.endsWith(asked) ? namesFor(table.title).flow : first.name,
    drawing,
    answers: new Map(
      [...answers]
        .filter(([id]) => used.has(id))
        .map(([id, answer]) => [id, asks.length === 1 && id === first.id ? '' : answer]),
    ),
    moved: new Set(table.fields.filter(({ id }) => moving.has(id)).map(({ title }) => title)),
  };
}

/** The same button for the new flow. */
function moved(part: FormField, all: readonly Merged[]): FormField {
  const { flow = '' } = part.data;
  const now = all.find(({ answers }) => answers.has(flow));
  if (part.kind !== BUTTON || now === undefined) return part;
  const answer = now.answers.get(flow) ?? '';
  const names = new Set<string>(WHENS.flat());
  const left = whensOf(part).filter(([title, is]) => is === PRESSER || !now.moved.has(title));
  return {
    ...part,
    data: {
      ...Object.fromEntries(Object.entries(part.data).filter(([key]) => !names.has(key))),
      flow: now.id,
      ...(answer !== '' && { answer }),
      ...Object.fromEntries(
        left.flatMap(([title, is], i) => {
          const [when, whenIs] = WHENS[i] ?? WHENS[0];
          return [
            [when, title],
            [whenIs, is],
          ];
        }),
      ),
    },
  };
}

export async function withOneFlow(design: Design, tables: readonly Table[]): Promise<Design> {
  const [flows, boards] = await Promise.all([
    Promise.all(
      Object.entries(design.flows).map(async ([id, { name, drawing }]): Promise<Flow> => {
        const read = await readDiagram(drawing);
        return { id, name, way: workflowOf(read) };
      }),
    ),
    Promise.all(
      Object.entries(design.boards).map(async ([id, board]) => {
        const parts = partsOf(await readDiagram(board.form));
        return { id, board, parts };
      }),
    ),
  ]);
  const buttons = boards.flatMap(({ parts }) => parts.filter(({ kind }) => kind === BUTTON));
  const presses = flows.flatMap((flow): Press[] => {
    const button = buttons.find(({ data }) => data['flow'] === flow.id);
    return button === undefined ? [] : [{ ...flow, text: button.text, whens: whensOf(button) }];
  });
  const all: Merged[] = [];
  tables.forEach((table) => {
    // One flow becomes a part of one other only
    const free = presses.filter(({ id }) => !all.some(({ answers }) => answers.has(id)));
    const next = mergedFor(table, free, tables);
    if (next !== undefined) all.push(next);
  });
  if (all.length === 0) return design;
  return {
    ...design,
    flows: Object.fromEntries(
      Object.entries(design.flows).flatMap(([id, flow]) => {
        const now = all.find(({ answers }) => answers.has(id));
        if (now === undefined) return [[id, flow] as const];
        return now.id === id
          ? [[id, { name: now.name, drawing: writeDiagram(now.drawing) }] as const]
          : [];
      }),
    ),
    boards: Object.fromEntries(
      boards.map(({ id, board, parts }) => {
        const next = parts.map((part) => moved(part, all));
        const isSame = next.every((part, i) => part === parts[i]);
        return [id, isSame ? board : { ...board, form: writeDiagram(boardOf(next)) }] as const;
      }),
    ),
  };
}
