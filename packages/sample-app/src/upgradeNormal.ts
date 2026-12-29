/**
 * With version 12 the tables of the first start say nothing twice: titles and states are in tables of their own, and each decision is a
 * row of the records. Only these tables are touched, and the expenses only while their flow is as the app has made it: somebody's own
 * way of doing it goes on as it is.
 */
import { changeTables, databaseOf, workflowOf, writeDiagram, type Diagram } from 'meguri/preact';

import { partsForRecords } from './approvalBoards';
import { flowForApproval, PRESSES, STATES, TITLES, type Columns } from './approvals';
import { withChange, withoutField } from './design';
import { BUTTON, CHOICE, COLUMNS, isFromTable } from './form';
import { RECORDS, refersTo, STATE_NAMES, withNames, withRecords } from './normal';
import {
  flowsOf,
  namesOf,
  numbered,
  renamed,
  shapeOf,
  waysOf,
  withNumbers,
  type Ids,
} from './renaming';
import { CLAIMS, listOfTitles, partForBack, type Part } from './seedBoards';
import { longWay, urgentWay } from './seedFlows';
import { noteOf } from './seedTables';
import { firstViews } from './seedViews';
import { setsIn } from './sets';
import type { Design, People, Row, Rows } from './store';
import { ME, tablesOf, type Table } from './tables';
import { ALL } from './user';
import { startsIn } from './waits';

type State = { readonly design: Design; readonly database: Diagram; readonly rows: Rows };

const EXPENSES = 'expenses';
/** A name for a DB, where it is still free. */
const withTableName = (database: Diagram, id: string, name: string): Diagram =>
  databaseOf(database).tables.some((table) => table.name === name)
    ? database
    : changeTables(database, (changes) => changes.changeTable(id, { name }));

const TITLE_NAMES = { title: noteOf('TABLE titles'), column: noteOf('COLUMN titles.name') };
/** The titles of the people. Whoever keeps them another way has chosen so. */
async function withTitles(state: State, people: People, more: readonly string[]): Promise<State> {
  const { table, title } = people.members;
  const { design, database, rows } = state;
  const column = tablesOf(database)
    .find(({ id }) => id === table)
    ?.fields.find(({ id }) => id === title);
  if (column?.asks !== 'text') return state;
  const own = rows[table] ?? [];
  const ways = await waysOf(design);
  const names = [...namesOf(own, title, ways), ...more];
  const made = withNames(database, rows, { ...TITLE_NAMES, names });
  const { ids, rows: next } = numbered(rows, made);
  const known = { [title]: ids };
  const list = listOfTitles(made.table);
  // Where people are added, their titles are too
  const listed = await renamed(design, known, ({ parts }) =>
    parts.some(
      ({ kind, data }) => kind === 'rows' && data['table'] === table && data['edits'] === ALL,
    )
      ? [...parts, { ...list, id: crypto.randomUUID(), span: COLUMNS }]
      : parts,
  );
  return {
    design: listed,
    database: withChange(withTableName(made.database, made.table, 'titles'), title, {
      kind: refersTo(made.table),
    }),
    rows: { ...next, [table]: withNumbers(own, known) },
  };
}

type Found = {
  readonly table: Table;
  readonly columns: Columns;
  readonly flow: string;
  readonly starts: Parameters<typeof flowForApproval>[2];
};
/** The expenses, if they still go the way that the app has made for them. */
async function foundIn({ design, database }: State): Promise<Found | undefined> {
  const id = databaseOf(database).tables.find(({ name }) => name === EXPENSES)?.id;
  const table = tablesOf(database).find((one) => one.id === id);
  if (table === undefined) return undefined;
  const columnOf = (title: string, asks: string): string =>
    table.fields.find((field) => field.title === title && field.asks === asks)?.id ?? '';
  const columns: Columns = {
    state: columnOf(TITLES.state, 'text'),
    turn: columnOf(TITLES.turn, 'text'),
    comment: columnOf(TITLES.comment, 'long'),
    by: columnOf(TITLES.by, 'row'),
    isAsked: true,
  };
  const { state, turn, comment, by } = columns;
  if ([state, turn, comment, by].includes('')) return undefined;
  const flows = await flowsOf(design);
  const [long, urgent] = [longWay(table.id), urgentWay(table.id)];
  const found = flows.flatMap(({ id: flow, way }) => {
    // The buttons with which it begins may have got other names
    const [one = '', other = ''] = startsIn(way);
    const ways = [
      [
        { text: one, way: long },
        { text: other, way: urgent },
      ],
      [
        { text: other, way: long },
        { text: one, way: urgent },
      ],
      [{ way: long }],
    ];
    const shape = shapeOf(way);
    return ways
      .filter((starts) => shapeOf(workflowOf(flowForApproval(table, columns, starts))) === shape)
      .map((starts) => ({ table, columns, flow, starts }));
  })[0];
  // Another flow that writes there too would not know of the new tables
  const isUsed = flows.some(
    (flow) =>
      flow.id !== found?.flow &&
      flow.way.steps.some(({ data }) =>
        Object.keys(setsIn(data)).some((column) => column === turn || column === comment),
      ),
  );
  return isUsed ? undefined : found;
}
/** What was said and by whom it was sent back, as far as it is known. */
function recordsOf(
  rows: readonly Row[],
  { state, comment }: Columns,
  { records, states }: { records: NonNullable<Columns['own']>['records']; states: Ids },
): Row[] {
  const { of, result, comment: says } = records;
  const back = states.get(STATES.back) ?? '';
  return rows
    .filter(({ values }) => (values[comment] ?? '') !== '' || values[state] === STATES.back)
    .map(({ id, values }, i): Row => ({
      id: String(i + 1),
      values: {
        [of]: id,
        [says]: values[comment] ?? '',
        // What was said before it was asked for again is known, but not what came of it
        [result]: values[state] === STATES.waits ? '' : (states.get(values[state] ?? '') ?? back),
      },
    }));
}
/** The parts of a board, with what goes another way now. */
function partsFor(
  parts: readonly Part[],
  { table, flow }: Found,
  now: Columns,
  { states, titles }: { states: string; titles: string },
): readonly Part[] {
  const { state, turn, by } = now;
  const titleOf = (column: string): string =>
    table.fields.find(({ id }) => id === column)?.title ?? '';
  const [says, history] = partsForRecords(now) ?? [];
  const isButton = ({ kind, data }: Part, answer: string): boolean =>
    kind === BUTTON && data?.['flow'] === flow && data['answer'] === answer;
  const isOpened = parts.some((part) => isButton(part, PRESSES.approve));
  const isThere = (one: Part | undefined): boolean => parts.some(({ text }) => text === one?.text);
  const next = parts.flatMap((part): Part[] => {
    const { kind, text, data = {} } = part;
    // What is sent back is with whom has asked for it
    if (isButton(part, PRESSES.again) && data['when'] === titleOf(turn))
      return [{ ...part, data: { ...data, when: titleOf(by) } }];
    if (isOpened && kind === 'text' && (text === titleOf(state) || text === titleOf(turn)))
      return [
        {
          ...part,
          kind: CHOICE,
          data: { ...data, table: text === titleOf(turn) ? titles : states },
        },
      ];
    const back = partForBack(table, now, {
      check: data['opens'] ?? '',
      hides: `${data['hides'] ?? ''} ${by}`,
    });
    const isMine =
      isFromTable(part) &&
      data['table'] === table.id &&
      data['where'] === turn &&
      data['is'] === ME &&
      !isThere(back);
    return isMine ? [part, { ...back, span: COLUMNS }] : [part];
  });
  const more = [says, history].flatMap((one) =>
    !isOpened || one === undefined || isThere(one) ? [] : [{ ...one, span: COLUMNS }],
  );
  const isSame =
    more.length === 0 && next.length === parts.length && next.every((part, i) => part === parts[i]);
  return isSame ? parts : [...next, ...more];
}
async function withStandingInTables(state: State, found: Found, people: People): Promise<State> {
  const { table, columns, flow, starts } = found;
  const { design, database, rows } = state;
  const titles = tablesOf(database)
    .find(({ id }) => id === people.members.table)
    ?.fields.find(({ id }) => id === people.members.title)?.refers?.table;
  if (titles === undefined) return state;
  const { state: standing, turn, comment } = columns;
  const old = rows[table.id] ?? [];
  const ways = await waysOf(design);
  const first = withNames(database, rows, {
    ...STATE_NAMES,
    names: [...STATE_NAMES.names, ...namesOf(old, standing, ways)],
  });
  const states = numbered(rows, first);
  // What is sent back is with whom has asked for it, which is in the row already
  const turns = old.filter(({ values }) => values[standing] !== STATES.back);
  const second = withNames(withTableName(first.database, first.table, 'states'), states.rows, {
    ...TITLE_NAMES,
    id: titles,
    names: namesOf(turns, turn, ways),
  });
  const whose = numbered(states.rows, second);
  const chosen = [
    [standing, first.table],
    [turn, second.table],
  ].reduce(
    (now, [column = '', to = '']) => withChange(now, column, { kind: refersTo(to) }),
    withoutField(second.database, comment),
  );
  const { database: last, records } = withRecords(chosen, table, {
    title: RECORDS,
    states: first.table,
    members: people.members.table,
  });
  const numberOf = (name: string): string => states.ids.get(name) ?? '';
  const now: Columns = {
    ...columns,
    comment: '',
    own: {
      states: {
        waits: numberOf(STATES.waits),
        back: numberOf(STATES.back),
        done: numberOf(STATES.done),
      },
      titles: whose.ids,
      records,
    },
  };
  const known = { [standing]: states.ids, [turn]: whose.ids };
  const next = await renamed(design, known, ({ parts }) =>
    partsFor(parts, found, now, {
      states: first.table,
      titles: second.table,
    }),
  );
  const { [flow]: mine } = next.flows;
  if (mine === undefined) throw new Error('the flow is gone');
  const drawing = writeDiagram(flowForApproval(table, now, starts));
  return {
    design: { ...next, flows: { ...next.flows, [flow]: { ...mine, drawing } } },
    database: withTableName(last, records.table, CLAIMS),
    rows: {
      ...whose.rows,
      [table.id]: withNumbers(old, known, comment),
      [records.table]: recordsOf(old, columns, { records, states: states.ids }),
    },
  };
}

export async function withNormal(state: State): Promise<State> {
  const { people } = state.design;
  if (people === undefined) return state;
  const found = await foundIn(state);
  const ways = found === undefined ? [] : await waysOf(state.design);
  const turns = found === undefined ? [] : namesOf([], found.columns.turn, ways);
  const titled = await withTitles(state, people, turns);
  const now = found === undefined ? titled : await withStandingInTables(titled, found, people);
  const tables = tablesOf(now.database);
  const names = databaseOf(now.database).tables;
  const tableOf = (name: string): Table | undefined =>
    tables.find(({ id }) => id === names.find((one) => one.name === name)?.id);
  const isWhole =
    tableOf(EXPENSES)?.fields.some(
      ({ title, asks }) => title === TITLES.state && asks === 'row',
    ) === true;
  const views = tables.some(({ id }) => id === people.members.table)
    ? firstViews({
        people,
        ...(isWhole && { expenses: tableOf(EXPENSES), records: tableOf(CLAIMS) }),
      })
    : {};
  return { ...now, design: { ...now.design, views: { ...now.design.views, ...views } } };
}
