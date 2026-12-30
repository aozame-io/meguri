/** Tables that were drawn by hand, and the SQL that they get beside them. */
import { describe, expect, test } from 'bun:test';

import { patched } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { withInner, familyOf } from '../src/shapes/place';
import { diagramFromText } from '../src/written/fromText';
import { thingId, thingIds } from './ids';
import { open } from './toldEditor';

const SHOP = `CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL UNIQUE);
CREATE TABLE orders (id bigint PRIMARY KEY, user_id bigint NOT NULL REFERENCES users (id));`;

/** A shop that no text is kept for, as one that was drawn. */
const drawn = () => open(diagramFromText(SHOP));

describe('SQL for tables that were drawn by hand', () => {
  test('is made with one step, and leaves all in its place', () => {
    const all = drawn();
    const { editor, commands, shape } = all;
    commands.add('rectangle', { x: 900, y: 900 });
    const places = () => ['users', 'orders'].map((name) => editor.bounds([shape(name).id]));
    const before = places();
    commands.makeTold('sql');
    expect(places()).toEqual(before);
    expect(all.text()).toMatchInlineSnapshot(`
      "CREATE TABLE users (
        id bigint PRIMARY KEY,
        mail text NOT NULL UNIQUE
      );

      CREATE TABLE orders (
        id bigint PRIMARY KEY,
        user_id bigint NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id)
      );"
    `);
    editor.undo();
    expect(commands.toldHere()).toBeUndefined();
  });
  test('goes both ways from then on', () => {
    const all = drawn();
    const { editor, commands, shape } = all;
    commands.makeTold('sql');
    const at = editor.bounds([shape('users').id]);
    commands.write(
      thingId(commands.toldHere()?.id ?? ''),
      all.text().replaceAll('users', 'people'),
    );
    expect(editor.bounds([shape('people').id])).toEqual(at);
    commands.endWriting();
    commands.addTable();
    editor.edit((page) =>
      patched(page, editor.selection(), (one) =>
        one.kind === 'shape' ? { ...one, box: { ...one.box, x: 3000, y: 3000 } } : one,
      ),
    );
    editor.select([]);
    expect(all.text().split('CREATE TABLE')).toHaveLength(4);
  });
  test('leaves what is no table outside', () => {
    const { editor, commands } = drawn();
    commands.add('rectangle', { x: 2000, y: 2000 });
    const [other = ''] = editor.selection();
    commands.makeTold('sql');
    const page = editor.page();
    const group = commands.toldHere()?.id ?? '';
    expect(withInner(familyOf(page.things), thingIds(group)).has(thingId(other))).toBe(false);
  });
  test('is refused where there is no table', () => {
    const { commands } = open();
    commands.add('rectangle', { x: 0, y: 0 });
    expect(() => commands.makeTold('sql')).toThrow(DiagramError);
  });
  test('comes from the clipboard too, and becomes tables', async () => {
    const all = open();
    await all.commands.paste(SHOP);
    expect(all.shape('users').shape).toBe('swimlane');
    expect(all.text()).toBe(SHOP);
  });
});
