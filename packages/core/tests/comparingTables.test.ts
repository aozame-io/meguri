/** What has changed about the tables of a database, told by columns and references. */
import { describe, expect, test } from 'bun:test';

import { changesFrom, type Change } from '../src/comparing';
import type { RowChange } from '../src/comparingTables';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram } from '../src/model';
import { takenBack } from '../src/takingBack';
import { thingId } from './ids';
import { open } from './toldEditor';

const EMPTY = JSON.parse(writeDiagram(open().editor.diagram())) as object;
const table = (id: string, x: number, text: string) => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  box: [x, 0, 200, 80],
  text,
  means: { as: 'table' },
});
const relation = (id: string, from: string, to: string) => ({
  kind: 'line',
  id,
  parent: 'layer',
  from: { thing: from },
  to: { thing: to },
  means: { as: 'relation' },
});
/** As an AI writes them: only what a box stands for. */
const read = (...things: object[]): Promise<Diagram> => {
  const layer = { kind: 'layer', id: 'layer' };
  const pages = [{ id: 'one', name: 'One', things: [layer, ...things] }];
  return readDiagram(JSON.stringify({ ...EMPTY, pages }));
};
const said = (rows: readonly RowChange[] = []): string[] =>
  rows.map(({ kind, was, now }) => `${kind}: ${[was, now].filter(Boolean).join(' | ')}`);
const tell = ({ kind, what, rows }: Change): string[] => [kind, what.join(' '), ...said(rows)];
const told = (was: Diagram, now: Diagram) => changesFrom(was, now).map(tell);
const users = (text = 'users\nPK id: bigint\nmail: text') => table('users', 0, text);
const orders = (text = 'orders\nPK id: bigint\nFK user_id: bigint') => table('orders', 400, text);
const has = relation('has', 'users', 'orders');

describe('changes of tables', () => {
  test('a file that is read twice has none', async () => {
    const things = [users(), orders(), has];
    expect(told(await read(...things), await read(...things))).toEqual([]);
  });
  test('a table is one change with its columns', async () => {
    const was = await read(users(), orders(), has);
    const now = await read(
      users('users\nPK id: bigint\nname: text\nNN mail: varchar'),
      orders('orders\nPK id: bigint\nFK user_id: bigint'),
      has,
    );
    expect(told(was, now)).toEqual([
      ['changed', 'text', 'new: name: text', 'changed: mail: text | NN mail: varchar'],
    ]);
    expect(told(now, was)).toEqual([
      ['changed', 'text', 'changed: NN mail: varchar | mail: text', 'gone: name: text'],
    ]);
  });
  test('a new name, a new table, one that is gone and a line', async () => {
    const was = await read(users(), orders());
    expect(told(was, await read(users('people\nPK id: bigint\nmail: text'), orders()))).toEqual([
      ['changed', 'text', 'changed: users | people'],
    ]);
    expect(told(was, await read(users()))).toEqual([['gone', '']]);
    expect(told(await read(users()), was)).toEqual([['new', '']]);
    const joined = await read(users(), orders(), has);
    expect(told(was, joined)).toEqual([['new', '', 'new: orders.user_id → users.id']]);
    expect(told(joined, was)).toEqual([['gone', '', 'gone: orders.user_id → users.id']]);
  });
  test('one with another id is known by its name', async () => {
    const was = await read(users(), orders(), has);
    const now = await read(
      { ...users('users\nPK id: bigint\nmail: varchar'), id: 'x' },
      { ...orders(), id: 'y' },
      relation('z', 'x', 'y'),
    );
    expect(told(was, now)).toEqual([['changed', 'text', 'changed: mail: text | mail: varchar']]);
  });
  test('columns in another order and a table that only moved', async () => {
    const was = await read(users());
    const turned = await read(users('users\nmail: text\nPK id: bigint'));
    expect(told(was, turned)).toEqual([['changed', 'place']]);
    expect(told(was, await read({ ...users(), box: [50, 0, 200, 80] }))).toEqual([
      ['changed', 'place'],
    ]);
  });
  test('a table goes back with all of its columns, and the others stay', async () => {
    const was = await read(users(), orders());
    const now = await read(
      users('people\nPK id: bigint\nname: text'),
      orders('orders\nNN id: int'),
    );
    const [page] = now.pages;
    if (page === undefined) throw new Error('no page');
    const next = { ...now, pages: [takenBack(was, page, { id: thingId('users') })] };
    const rows = changesFrom(was, next).flatMap((one) => said(one.rows));
    expect(rows).toEqual(['changed: PK id: bigint | PK, NN id: int', 'gone: FK user_id: bigint']);
  });
});
