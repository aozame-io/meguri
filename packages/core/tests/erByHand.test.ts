/** Tables that were drawn by hand, and the ER diagram of Mermaid that they get. */
import { describe, expect, test } from 'bun:test';

import { inserted } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newShape } from '../src/file/fresh';
import { blockText, writeMermaid } from '../src/file/mermaid';
import { richOf } from '../src/model';
import { familyOf, withInner } from '../src/shapes/place';
import { diagramFromText } from '../src/written/fromText';
import { thingId, thingIds } from './ids';
import { open } from './toldEditor';

const SHOP = `CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL UNIQUE);
CREATE TABLE orders (id bigint PRIMARY KEY, user_id bigint NOT NULL REFERENCES users (id));`;
const ER = `erDiagram
  users {
    bigint id PK
    text mail UK "NOT NULL"
  }
  orders {
    bigint id PK
    bigint user_id FK "NOT NULL"
  }
  users ||--o{ orders : " "`;
/** A shop that no text is kept for, as one that was drawn. */
const drawn = () => open(diagramFromText(SHOP));

describe('an ER diagram of Mermaid for tables that were drawn by hand', () => {
  test('is what a page of tables is written as', () => {
    const page = diagramFromText(SHOP);
    expect(writeMermaid(page).trim()).toBe(ER);
    expect(blockText(page.pages[0] ?? expect.unreachable())?.trim()).toBe(ER);
  });
  test('stands beside the tables, which stay where they are', () => {
    const all = drawn();
    const { editor, commands, shape } = all;
    const places = () => ['users', 'orders'].map((name) => editor.bounds([shape(name).id]));
    const before = places();
    commands.makeTold();
    expect(all.text().trim()).toBe(ER);
    expect(places()).toEqual(before);
    commands.write(
      thingId(commands.toldHere()?.id ?? ''),
      all.text().replaceAll('users', 'people'),
    );
    expect(editor.bounds([shape('people').id])).toEqual(before[0]);
  });
  test('tells the tables alone where there is more on the page', () => {
    const all = drawn();
    const { editor, commands } = all;
    commands.add('rectangle', { x: 2000, y: 2000 });
    const [other = ''] = editor.selection();
    expect(writeMermaid(editor.diagram())).toStartWith('flowchart');
    commands.makeTold('er');
    expect(all.text().trim()).toBe(ER);
    const group = commands.toldHere()?.id ?? '';
    expect(withInner(familyOf(editor.page().things), thingIds(group)).has(thingId(other))).toBe(
      false,
    );
  });
  test('comes of shapes that were given their meaning later', () => {
    const all = open();
    const { editor, commands } = all;
    const box = newShape('rectangle', editor.layer(), { x: 0, y: 0, width: 160, height: 80 });
    editor.edit((page) => inserted(page, [{ ...box, text: richOf('users') }]));
    expect(writeMermaid(editor.diagram())).toStartWith('flowchart');
    editor.select([box.id]);
    commands.makeTables();
    expect(writeMermaid(editor.diagram())).toStartWith('erDiagram\n  users');
  });
  test('is refused where there is no table', () => {
    const { commands } = open();
    commands.add('rectangle', { x: 0, y: 0 });
    expect(() => commands.makeTold('er')).toThrow(DiagramError);
  });
});
