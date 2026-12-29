/** What the lists and the other parts make anew. Each of the three can be made from any of them, and does without the others. */
import type { Workflow } from 'meguri/preact';

import { boardForWaits } from './approvalBoards';
import { freeTitle, withTableFor } from './design';
import { flowFrom } from './flow';
import { boardFor, dashboardFor } from './form';
import type { Row } from './store';
import type { Field, Table } from './tables';
import type { Board, Flow, Kept } from './useKept';
import { firstFields } from './views';
import { say } from './words';

type Drawings = Pick<
  Kept,
  | 'boards'
  | 'flows'
  | 'views'
  | 'database'
  | 'changeBoard'
  | 'changeFlow'
  | 'changeView'
  | 'changeDatabase'
>;
/** A new board, with a button that begins the flow when there are fields or a flow. With null for it there is none. Returns its id. */
export function newBoard(
  { boards, changeBoard }: Drawings,
  title = say('New board', '新しいボード'),
  fields: readonly Field[] = [],
  flow?: string | null,
  answers?: readonly string[],
): string {
  const id = crypto.randomUUID();
  const name = freeTitle(title, Object.values(boards));
  changeBoard(id, { name, form: boardFor(fields, flow, answers) });
  return id;
}
/** A new board on which the rows go on that wait in a flow. Returns its id. */
export function newBoardForWaits(
  { boards, changeBoard }: Drawings,
  { name }: Flow,
  { table, way, flow }: { table: Table; way: Workflow; flow: string },
): string {
  const id = crypto.randomUUID();
  changeBoard(id, {
    name: freeTitle(say(`Go on: ${name}`, `${name}：続きのボタン`), Object.values(boards)),
    form: boardForWaits(table, { way, flow }),
  });
  return id;
}
/** Another board that is the same. Returns its id. */
export function copyOf({ boards, changeBoard }: Drawings, board: Board): string {
  const id = crypto.randomUUID();
  changeBoard(id, { ...board, name: freeTitle(board.name, Object.values(boards)) });
  return id;
}
/** A new board that shows what is in the table. Returns its id. */
export function newDashboard(
  { boards, changeBoard }: Drawings,
  table: Table,
  rows: readonly Row[],
): string {
  const id = crypto.randomUUID();
  const title = say(`Dashboard: ${table.title}`, `${table.title}のダッシュボード`);
  changeBoard(id, {
    name: freeTitle(title, Object.values(boards)),
    form: dashboardFor(table, rows),
  });
  return id;
}
/** A new flow, which saves in the table if there is one. Returns its id. */
export function newFlow(
  { flows, changeFlow }: Drawings,
  title = say('New flow', '新しいフロー'),
  table = '',
): string {
  const id = crypto.randomUUID();
  changeFlow(id, { name: freeTitle(title, Object.values(flows)), drawing: flowFrom(table) });
  return id;
}
/** A new table, with a column for each of the fields. Returns its id. */
export function newTable(
  { database, changeDatabase }: Drawings,
  tables: readonly Table[],
  title = say('New table', '新しいテーブル'),
  fields: readonly Pick<Field, 'title' | 'asks' | 'refers'>[] = [],
): string {
  const made = withTableFor(database, freeTitle(title, tables), fields);
  changeDatabase(made.database);
  return made.id;
}
/** A new view, which begins as all of the table. Returns its id. */
export function newView(
  { views, changeView }: Drawings,
  tables: readonly Table[],
  { id: table, title }: Table,
): string {
  const id = crypto.randomUUID();
  const name = freeTitle(say(`View of ${title}`, `${title}のビュー`), Object.values(views));
  changeView(id, { name, table, fields: firstFields(tables, table) });
  return id;
}
