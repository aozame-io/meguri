/** The boards and the flows of the app, as tables to look at: a board can list them like the rows of any other table. They are not in the drawing. */
import { linkTo } from './route';
import type { Row } from './store';
import type { Table } from './tables';
import type { Kept } from './useKept';
import { PLACE_NAMES, say } from './words';

export const BOARDS = '@boards';
const [FLOWS, NAME] = ['@flows', '@name'];
export const isOfApp = (table: string): boolean => table === BOARDS || table === FLOWS;

const tableOf = (id: string, title: string): Table => ({
  id,
  title,
  fields: [
    {
      id: NAME,
      title: say('Name', '名前'),
      asks: 'text',
      isWhole: false,
      isRequired: false,
      isUnique: false,
      isKey: false,
      isNumbered: false,
      refers: undefined,
      first: '',
    },
  ],
});
const rowsOf = (all: Readonly<Record<string, { readonly name: string }>>): Row[] =>
  // A list begins with the newest, and these are to stand as on their own page
  Object.entries(all)
    .map(([id, { name }]) => ({ id, values: { [NAME]: name } }))
    .toReversed();

export const appTables = ({
  boards,
  flows,
}: Pick<Kept, 'boards' | 'flows'>): { table: Table; rows: readonly Row[] }[] => [
  { table: tableOf(BOARDS, PLACE_NAMES.board), rows: rowsOf(boards) },
  { table: tableOf(FLOWS, PLACE_NAMES.flow), rows: rowsOf(flows) },
];
/** The page that a row stands for. */
export const hrefOfApp = (table: string, { id }: Row): string =>
  linkTo({ part: table === BOARDS ? 'board' : 'flow', id });
