/** The boards and the flows of the app, as tables to look at: a board can list them like the rows of any other table. They are not in the drawing. */
import { linkTo } from './route';
import type { Row } from './store';
import type { Field, Table } from './tables';
import type { Kept } from './useKept';
import { PLACE_NAMES, say } from './words';

export const BOARDS = '@boards';
const [FLOWS, NAME] = ['@flows', '@name'];
/** What a board is for, in the words of who made it. */
export const KIND = '@kind';
export const KIND_NAME = say('Kind', '種類');
/** The kind of the boards with which somebody asks for something. */
export const FORM = say('Form', '申請書');
export const isOfApp = (table: string): boolean => table === BOARDS || table === FLOWS;

const fieldFor = (id: string, title: string): Field => ({
  id,
  title,
  asks: 'text',
  isWhole: false,
  isRequired: false,
  isUnique: false,
  isKey: false,
  isNumbered: false,
  refers: undefined,
  first: '',
});
const NAMED = fieldFor(NAME, say('Name', '名前'));
type One = { readonly name: string; readonly kind?: string };
const rowsOf = (all: Readonly<Record<string, One>>): Row[] =>
  // A list begins with the newest, and these are to stand as on their own page
  Object.entries(all)
    .map(([id, { name, kind = '' }]) => ({ id, values: { [NAME]: name, [KIND]: kind } }))
    .toReversed();

export const appTables = ({
  boards,
  flows,
}: Pick<Kept, 'boards' | 'flows'>): { table: Table; rows: readonly Row[] }[] => [
  {
    table: { id: BOARDS, title: PLACE_NAMES.board, fields: [NAMED, fieldFor(KIND, KIND_NAME)] },
    rows: rowsOf(boards),
  },
  { table: { id: FLOWS, title: PLACE_NAMES.flow, fields: [NAMED] }, rows: rowsOf(flows) },
];
/** The page that a row stands for. */
export const hrefOfApp = (table: string, { id }: Row): string =>
  linkTo({ part: table === BOARDS ? 'board' : 'flow', id });
