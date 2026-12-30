/** Boxes and lines that were drawn freely, which become tables and relations, and can be free again. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { rowsFrom } from '../src/database/freeText';
import { databaseIn } from '../src/database/tables';
import { inserted, patched } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { endAt, endOn, plain, richOf, type Page, type Shape, type Thing } from '../src/model';
import { thingId, thingIds } from './ids';
import { open } from './toldEditor';

const at = (x: number, y: number, width = 160, height = 80) => ({ x, y, width, height });

/** A page with boxes, texts and lines, and the ids of those by what they say. */
function drawing() {
  const all = open();
  const { editor } = all;
  const layer = editor.layer();
  const put = (thing: Thing): string => {
    editor.edit((page) => inserted(page, [thing]));
    return thing.id;
  };
  const shape = (text: string, box = at(0, 0), form = 'rectangle', more: Partial<Shape> = {}) =>
    put({ ...newShape(form, layer, box), text: richOf(text), ...more });
  const line = (from: string, to: string, text = '') =>
    put({
      ...newLine(layer, endAt(thingId(from)), endAt(thingId(to)), 'straight'),
      text: richOf(text),
    });
  const make = (...ids: ThingId[]) => {
    editor.select(ids);
    all.commands.makeTables();
  };
  const free = (...ids: ThingId[]) => {
    editor.select(ids);
    all.commands.free();
  };
  /** Each table with its rows, and what refers to what. */
  const says = () => {
    const { tables, references } = databaseIn(editor.page());
    const { byId } = editor.scene().family;
    const nameOf = (id: string) => tables.find((one) => one.id === id)?.name ?? '';
    return {
      tables: Object.fromEntries(
        tables.map(({ name, columns }) => [
          name,
          columns.map(({ id }) => plain(byId.get(id)?.text ?? [])),
        ]),
      ),
      references: references.map(({ from, to, columns }) => [
        nameOf(from),
        nameOf(to),
        columns.length,
      ]),
    };
  };
  return { ...all, layer, put, box: shape, join: line, make, free, says };
}
/** The things of a page by their ids, in no order. */
const byId = (page: Page) => Object.fromEntries(page.things.map((thing) => [thing.id, thing]));

describe('lines of text as columns', () => {
  test('take what people write', () => {
    expect(
      rowsFrom('users', [
        '- id bigint',
        '・name',
        'mail varchar(255) UK',
        'age: int',
        'team_id (FK)',
      ]),
    ).toEqual(['PK  id: bigint', 'name', 'UK  mail: varchar(255)', 'age: int', 'FK  team_id']);
  });
  test('leave a key where it is said', () => {
    expect(rowsFrom('users', ['PK  code', 'id'])).toEqual(['PK  code', 'id']);
    expect(rowsFrom('orders', ['order_id', 'first name'])).toEqual(['PK  order_id', 'first name']);
  });
});

describe('a box that becomes a table', () => {
  test('reads its lines, stays in its place, and is a box again', () => {
    const { editor, box, make, free, says, commands } = drawing();
    const id = box('users\nid\nname', at(100, 50), 'ellipse');
    const before = editor.page();
    make(thingId(id));
    expect(says().tables).toEqual({ users: ['PK  id', 'name'] });
    expect(editor.bounds(thingIds(id))).toMatchObject({ x: 100, y: 50 });
    expect(commands.canMakeTables()).toBeUndefined();
    expect(commands.canFree()).toBe(true);
    free(thingId(id));
    expect(byId(editor.page())).toEqual(byId(before));
    expect(commands.canFree()).toBe(false);
  });
  test('gets a key where it has no columns, and goes back without it', () => {
    const { editor, box, make, free, says } = drawing();
    const id = box('users');
    const before = editor.page();
    make(thingId(id));
    expect(says().tables).toEqual({ users: ['PK  id: bigint = AUTO_INCREMENT'] });
    free(thingId(id));
    expect(byId(editor.page())).toEqual(byId(before));
  });
  test('keeps what was changed since', () => {
    const { editor, commands, box, make, free, shape } = drawing();
    const id = box('users\nid');
    make(thingId(id));
    commands.addColumn();
    editor.select(thingIds(id));
    commands.nameTable({ name: 'people' });
    commands.nudge({ x: 30, y: 0 });
    free(thingId(id));
    const now = shape('people\nPK  id\ncolumn: text');
    expect(now).toMatchObject({ id, shape: 'rectangle', box: { x: 30, y: 0 } });
    expect(editor.page().things).toHaveLength(2);
  });
  test('takes the texts that lie on it, and gives them back', () => {
    const { editor, box, make, free, says } = drawing();
    const id = box('', at(0, 0, 200, 150));
    const title = box('users', at(10, 5, 100, 20), 'text');
    const first = box('id', at(10, 40, 60, 20), 'text');
    const type = box('bigint', at(80, 40, 60, 20), 'text');
    const mail = box('mail', at(10, 70, 100, 20), 'text');
    const apart = box('not in it', at(0, 300, 100, 20), 'text');
    const before = editor.page();
    make(thingId(id));
    expect(says().tables).toEqual({ users: ['PK  id: bigint', 'mail'] });
    const ids = editor.page().things.map((thing) => thing.id);
    expect([title, first, type].some((one) => ids.includes(thingId(one)))).toBe(false);
    expect(ids).toContain(thingId(mail));
    expect(ids).toContain(thingId(apart));
    free(thingId(id));
    expect(byId(editor.page())).toEqual(byId(before));
  });
  test('is none where other things stand in it', () => {
    const { editor, commands, box, make, says } = drawing();
    const area = box('The shop', at(0, 0, 600, 400));
    const [a, b] = [box('users', at(20, 50, 100, 60)), box('orders', at(300, 50, 100, 60))];
    editor.select(thingIds(area));
    expect(commands.canMakeTables()).toBeUndefined();
    make(thingId(area), thingId(a), thingId(b));
    expect(Object.keys(says().tables)).toEqual(['users', 'orders']);
    expect(editor.scene().family.byId.get(area)).toMatchObject({ shape: 'rectangle' });
  });
});

describe('a line that becomes a relation', () => {
  test('comes with the boxes that it goes between', () => {
    const { editor, box, join, make, free, says, commands } = drawing();
    const [a, b] = [box('users'), box('orders\nid int', at(400, 0))];
    const line = join(a, b, 'has');
    const before = editor.page();
    editor.select(thingIds(line));
    expect(commands.canMakeTables()).toBe('relations');
    make(thingId(line));
    expect(says()).toEqual({
      tables: {
        users: ['PK  id: bigint = AUTO_INCREMENT'],
        orders: ['PK  id: int', 'FK, NN  user_id: bigint'],
      },
      references: [['orders', 'users', 1]],
    });
    expect(commands.databaseProblems()).toEqual([]);
    free(thingId(a), thingId(b));
    expect(byId(editor.page())).toEqual(byId(before));
    editor.undo();
    editor.undo();
    expect(byId(editor.page())).toEqual(byId(before));
  });
  test('uses the column that is there, and leaves it as it was', () => {
    const { editor, box, join, make, free, says } = drawing();
    const [a, b] = [box('orders\nid\nuser_id int'), box('users\nid', at(400, 0))];
    const line = join(a, b);
    make(thingId(a), thingId(b));
    // The table with the column refers, wherever the line began
    expect(says().references).toEqual([['orders', 'users', 1]]);
    expect(says().tables['orders']).toEqual(['PK  id', 'FK  user_id: int']);
    free(thingId(line));
    expect(says().tables['orders']).toEqual(['PK  id', 'user_id: int']);
    expect(says().references).toEqual([]);
    expect(editor.page().things.find(({ id }) => id === line)).toMatchObject({
      from: { thing: a },
      to: { thing: b },
      end: { head: 'classic' },
    });
  });
  test('goes by what is written on it', () => {
    const { box, join, make, says, commands } = drawing();
    const ids = ['a', 'b', 'c', 'd'].map((name, i) => thingId(box(`${name}s\nid`, at(i * 400, 0))));
    const [a = '', b = '', c = '', d = ''] = ids;
    join(a, b, 'N:1');
    join(b, c, '1:1');
    join(c, d, '多対多');
    make(...ids);
    expect(says().references).toEqual([
      ['as', 'bs', 1],
      ['cs', 'bs', 1],
    ]);
    expect(says().tables['cs']?.at(-1)).toMatch(/UK/u);
    expect(commands.databaseProblems().map(({ kind }) => kind)).toContain('crowd');
  });
  test('may end beside the boxes, and goes back there with them', () => {
    const { editor, layer, box, make, free, put, says, commands } = drawing();
    const [a, b] = [box('users\nid'), box('orders\nid', at(400, 0))];
    const line = put(
      newLine(layer, endOn({ x: 165, y: 40 }), endOn({ x: 395, y: 40 }), 'straight'),
    );
    const before = editor.page();
    make(thingId(a), thingId(b));
    expect(says().references).toEqual([['orders', 'users', 1]]);
    free(thingId(line));
    expect(byId(editor.page())[line]).toEqual(byId(before)[line]);
    make(thingId(line));
    editor.select(thingIds(a, b));
    commands.nudge({ x: 0, y: 100 });
    free(thingId(a), thingId(b));
    expect(byId(editor.page())[line]).toMatchObject({
      from: { point: { x: 165, y: 140 } },
      to: { point: { x: 395, y: 140 } },
    });
  });
  test('can go the other way, and back', () => {
    const { editor, box, join, make, says, commands } = drawing();
    const [a, b] = [box('users\nid'), box('teams\nid', at(400, 0))];
    const line = join(a, b);
    make(thingId(line));
    editor.select(thingIds(line));
    expect(says().references).toEqual([['teams', 'users', 1]]);
    commands.turnRelation();
    expect(says().references).toEqual([['users', 'teams', 1]]);
    expect(says().tables).toEqual({ users: ['PK  id', 'FK, NN  team_id'], teams: ['PK  id'] });
    commands.turnRelation();
    expect(says().references).toEqual([['teams', 'users', 1]]);
  });
  test('keeps a column that somebody has changed', () => {
    const { editor, box, join, make, free, says, commands } = drawing();
    const [a, b] = [box('users\nid'), box('orders\nid', at(400, 0))];
    const line = join(a, b);
    make(thingId(line));
    const column = databaseIn(editor.page()).references[0]?.columns[0] ?? '';
    editor.select(thingIds(column));
    commands.changeColumn({ name: 'buyer_id' });
    free(thingId(line));
    expect(says().tables['orders']).toEqual(['PK  id', 'NN  buyer_id']);
  });
});

describe('what was drawn freely', () => {
  test.each(['json', 'drawio'] as const)('is known after it was saved as %s', async (format) => {
    const { editor, box, join, make } = drawing();
    const [a, b] = [box('users\nid', at(0, 0), 'ellipse'), box('orders', at(400, 0))];
    const line = join(a, b);
    make(thingId(a), thingId(b));
    const again = open(await readDiagram(writeDiagram({ ...editor.diagram(), format })));
    expect(databaseIn(again.editor.page())).toEqual(databaseIn(editor.page()));
    again.editor.select(thingIds(a, b));
    again.commands.free();
    const things = again.editor.page().things.filter(({ kind }) => kind !== 'layer');
    expect(things.map(({ id }) => id).toSorted()).toEqual(thingIds(a, b, line).toSorted());
    expect(again.shape('users\nid')).toMatchObject({ shape: 'ellipse', box: at(0, 0) });
  });
  test('is found in copies too', async () => {
    const { editor, commands, box, join, make, things } = drawing();
    const [a, b] = [box('users\nid'), box('orders\nid', at(400, 0))];
    join(a, b);
    make(thingId(a), thingId(b));
    await commands.paste(commands.copied() ?? '');
    const copies = editor.selection();
    commands.free();
    expect(
      things().filter((one) => one.kind === 'shape' && one.shape === 'rectangle'),
    ).toHaveLength(2);
    const line = things().find((one) => one.kind === 'line' && one.means === undefined);
    expect(
      line?.kind === 'line' &&
        [line.from.thing, line.to.thing].every((id) => copies.includes(thingId(id ?? ''))),
    ).toBe(true);
  });
  test('becomes a plain box where nobody can read how it was', () => {
    const { editor, box, make, free, shape } = drawing();
    const id = box('users\nid');
    make(thingId(id));
    editor.edit((page) =>
      patched(page, [id], (one) => ({ ...one, means: { as: 'table', was: '?' } })),
    );
    free(thingId(id));
    expect(shape('users\nPK  id')).toMatchObject({ shape: 'rectangle' });
  });
});
