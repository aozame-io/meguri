/**
 * What the app itself keeps, as tables to look at: its boards, its flows, and what was sent through them. They are read out of these each
 * time, so they are never behind, and boards show them like any other table. They are not in the drawing: what they say is changed where
 * it is made.
 */
import { formOf } from 'meguri/preact';

import { waitsFor } from './flow';
import { BUTTON } from './form';
import { linkTo } from './route';
import { nameOf, stateOf, toneOf } from './state';
import type { Row, Values } from './store';
import type { Asks, Field, Table } from './tables';
import type { Board, Kept } from './useKept';
import { ALL } from './user';
import { say } from './words';

export const [BOARDS, SENT] = ['@boards', '@sent'] as const;
const FLOWS = '@flows';
export const isOfApp = (table: string): boolean => [BOARDS, FLOWS, SENT].some((id) => id === table);
/** The columns that boards pick their rows by. */
export const [WHO, FLOW, BY] = ['@who', '@flow', '@by'] as const;
const [STATE, NAME, BOARD, DAY, TONE, ID] = [
  '@state',
  '@name',
  '@board',
  '@day',
  '@tone',
  '@id',
] as const;

const field = (id: string, title: string, asks: Asks, more: Partial<Field> = {}): Field => ({
  id,
  title,
  asks,
  isWhole: false,
  isRequired: false,
  isUnique: false,
  isKey: false,
  isNumbered: false,
  refers: undefined,
  first: '',
  ...more,
});
const name = field(NAME, say('Name', '名前'), 'text');
const flow = { refers: { table: FLOWS, field: ID } };
const TABLES = [
  {
    id: BOARDS,
    title: say('Boards', 'ボード'),
    fields: [
      name,
      field(WHO, say('Who can send it', '申請できる人'), 'name', { isMany: true }),
      field(FLOW, say('Flows that it begins', '始めるフロー'), 'row', { ...flow, isMany: true }),
    ],
  },
  {
    id: SENT,
    title: say('Sent', '申請'),
    fields: [
      field(NAME, say('What', '件名'), 'text'),
      field(STATE, say('State', '状態'), 'text', { tone: TONE }),
      field(WHO, say('Who approves it next', '判定する人'), 'name', { isMany: true }),
      field(BY, say('Sent by', '送信した人'), 'text'),
      field(DAY, say('Day', '送信した日'), 'date'),
      field(FLOW, say('Flow', 'フロー'), 'row', flow),
      field(BOARD, say('Board', 'ボード'), 'row', { refers: { table: BOARDS, field: ID } }),
    ],
  },
  { id: FLOWS, title: say('Flows', 'フロー'), fields: [name] },
] as const satisfies readonly Table[];
/** What is seen of these at first: what their own rows are called, and not what is only of use to pick them by. */
export const SEEN = { [BOARDS]: [WHO, FLOW].join(' '), [SENT]: [WHO, BOARD].join(' ') } as const;

/** The buttons of a board that begin a flow which is there. */
const sendersOn = ({ form }: Board, { flows }: Pick<Kept, 'flows'>) =>
  formOf(form).fields.filter(
    ({ kind, data }) => kind === BUTTON && Object.hasOwn(flows, data['flow'] ?? ''),
  );
const lines = (all: readonly string[]): string => [...new Set(all)].join('\n');
const rowOf = (id: string, values: Values): Row => ({ id, values });
/** As the browser of the reader has the day. */
const dayOf = (at: string): string => new Date(at).toLocaleDateString('sv-SE');

export function appTables(
  kept: Pick<Kept, 'boards' | 'flows' | 'runs'>,
): { table: Table; rows: readonly Row[] }[] {
  const { boards, flows, runs } = kept;
  const rows: Readonly<Record<string, readonly Row[]>> = {
    [BOARDS]: Object.entries(boards).map(([id, board]) => {
      const senders = sendersOn(board, kept);
      return rowOf(id, {
        [NAME]: board.name,
        [WHO]: lines(
          senders.map(({ data }) => ((data['for'] ?? '') === '' ? ALL : (data['for'] ?? ''))),
        ),
        [FLOW]: lines(senders.map(({ data }) => data['flow'] ?? '')),
      });
    }),
    [SENT]: runs.map((run) =>
      rowOf(run.id, {
        [NAME]: nameOf(run),
        [STATE]: stateOf(run),
        [TONE]: toneOf(run),
        [WHO]: waitsFor(run) ?? '',
        [BY]: run.by ?? '',
        [DAY]: dayOf(run.at),
        [FLOW]: run.flow,
        [BOARD]: run.board,
      }),
    ),
    [FLOWS]: Object.entries(flows).map(([id, one]) => rowOf(id, { [NAME]: one.name })),
  };
  return TABLES.map((table) => ({
    table: { ...table, fields: [...table.fields] },
    rows: rows[table.id] ?? [],
  }));
}
/** The page that a row stands for. The way back from something that was sent leads to the board where it was pressed. */
export function hrefOfApp(table: string, { id, values }: Row, board = ''): string {
  if (table === BOARDS) return linkTo({ part: 'board', id });
  if (table === FLOWS) return linkTo({ part: 'flow', id });
  return linkTo({ part: 'flow', id: values[FLOW], view: 'run', more: [id, board] });
}
