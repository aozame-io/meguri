/** Files in which somebody wrote by hand what a box or a line stands for, as an AI does. */
import { describe, expect, test } from 'bun:test';

import { databaseIn } from '../src/database/tables';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, type Page } from '../src/model';
import { thingIds } from './ids';
import { open } from './toldEditor';

const box = (id: string, x: number, text: string, more: object = {}) => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  box: [x, 0, 160, 80],
  text,
  ...more,
});
const line = (id: string, from: string, to: string, more: object = {}) => ({
  kind: 'line',
  id,
  parent: 'layer',
  from: { thing: from },
  to: { thing: to },
  ...more,
});
const TABLE = { means: { as: 'table' } };
const RELATION = { means: { as: 'relation' } };
const EMPTY = JSON.parse(writeDiagram(open().editor.diagram())) as object;
const fileOf = (...things: object[]): string => {
  const layer = { kind: 'layer', id: 'layer' };
  return JSON.stringify({
    ...EMPTY,
    pages: [{ id: 'one', name: 'One', things: [layer, ...things] }],
  });
};
const pageOf = async (text: string): Promise<Page> => {
  const { pages } = await readDiagram(text);
  return pages[0] ?? expect.unreachable();
};
const says = (page: Page) => {
  const { tables, references } = databaseIn(page);
  const nameOf = (id: string) => tables.find((one) => one.id === id)?.name;
  return {
    tables: tables.map(({ name, columns }) => [name, columns.map((one) => one.name)]),
    references: references.map(({ from, to }) => [nameOf(from), nameOf(to)]),
  };
};
const SHOP = [
  box('users', 0, 'users\nid bigint\nmail text', TABLE),
  box('orders', 400, 'orders\nid bigint', TABLE),
];

describe('what a file says of its boxes and lines', () => {
  test('makes tables and relations of them when it is opened', async () => {
    const page = await pageOf(fileOf(...SHOP, line('has', 'users', 'orders', RELATION)));
    expect(says(page)).toEqual({
      tables: [
        ['users', ['id', 'mail']],
        ['orders', ['id', 'user_id']],
      ],
      references: [['orders', 'users']],
    });
    expect(page.things.map(({ id }) => id)).toContainValues(['users', 'orders', 'has']);
  });
  test('gives a table the height of all its rows, with those that a relation adds', async () => {
    const page = await pageOf(fileOf(...SHOP, line('has', 'users', 'orders', RELATION)));
    const heightOf = (id: string) => {
      const shape = page.things.find((one) => one.id === id);
      return shape?.kind === 'shape' ? shape.box.height : 0;
    };
    const rows = page.things.filter(({ parent }) => parent === 'orders');
    expect(heightOf('orders')).toBe(heightOf(rows[0]?.id ?? '') * (rows.length + 1));
  });
  test('can be taken away again', async () => {
    const diagram = await readDiagram(fileOf(...SHOP, line('has', 'users', 'orders', RELATION)));
    const { editor, commands } = open(diagram);
    editor.select(thingIds('users', 'orders', 'has'));
    commands.free();
    const texts = editor.page().things.map((thing) => ('text' in thing ? plain(thing.text) : ''));
    expect(texts).toContain('users\nid bigint\nmail text');
    expect(databaseIn(editor.page()).tables).toEqual([]);
  });
  test('leaves all else as it was', async () => {
    const other = box('free', 800, 'users of all kinds\nid bigint');
    const page = await pageOf(fileOf(...SHOP, other));
    const alone = await pageOf(fileOf(other));
    const freeIn = ({ things }: Page) => things.find(({ id }) => id === 'free');
    expect(freeIn(page)).toEqual(freeIn(alone));
  });
  test('stays the same from the first time on', async () => {
    const once = await readDiagram(fileOf(...SHOP, line('has', 'users', 'orders', RELATION)));
    const text = writeDiagram(once);
    expect(writeDiagram(await readDiagram(text))).toBe(text);
    // How they were is there to be read, and not a text within the text
    const { pages } = JSON.parse(text) as { pages: [{ things: { id: string; means?: object }[] }] };
    expect(pages[0].things.find(({ id }) => id === 'users')?.means).toMatchObject({
      as: 'table',
      was: { thing: { shape: 'rectangle' } },
    });
  });
  test('may name a relation alone, and a note', async () => {
    const page = await pageOf(
      fileOf(
        box('users', 0, 'users\nid bigint'),
        box('notes', 400, 'notes\nid bigint', { shape: 'note', ...TABLE }),
        line('has', 'users', 'notes', RELATION),
      ),
    );
    expect(says(page).references).toEqual([['notes', 'users']]);
  });
  test('is no harm where it means nothing', async () => {
    const page = await pageOf(
      fileOf(box('users', 0, 'users'), { ...line('has', 'users', 'gone', RELATION) }),
    );
    expect(says(page)).toEqual({ tables: [], references: [] });
  });
  test('goes for a `.drawio` file too', async () => {
    const style = 'rounded=0;whiteSpace=wrap;html=1;meguriMeans=table;';
    const page = await pageOf(
      `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="users" value="users&lt;br&gt;id bigint" style="${style}" vertex="1" parent="1"><mxGeometry width="160" height="80" as="geometry"/></mxCell></root></mxGraphModel>`,
    );
    expect(says(page).tables).toEqual([['users', ['id']]]);
  });
});
