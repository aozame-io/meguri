/** Files of Mermaid and SQL that a drawing is saved in, and that others change too. */
import { describe, expect, test } from 'bun:test';

import { inserted, moved, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { isTold, withTold, writeTold } from '../src/file/told';
import { plain, richOf, type Diagram, type Page, type Shape, type Thing } from '../src/model';
import { thingId } from './ids';

const SQL = `-- the shop
CREATE TABLE users (
  id bigint PRIMARY KEY, -- who
  name text
);

CREATE TABLE orders (
  id bigint PRIMARY KEY,
  user_id bigint REFERENCES users (id)
);
CREATE INDEX late ON orders (user_id);
`;
const FLOW = '%% the way\nflowchart TD\n  A[Start] --> B{Ok?}\n  B -->|yes| C[End]\n';
const CALLS = 'sequenceDiagram\n  Alice->>Bob: Hi\n';

const shapeIn = ({ pages: [page] }: Diagram, start: string): Shape => {
  const found = page?.things.find(
    (one): one is Shape => one.kind === 'shape' && plain(one.text).includes(start),
  );
  if (found === undefined) throw new Error(`nothing says ${start}`);
  return found;
};
const changed = (diagram: Diagram, change: (page: Page) => Page): Diagram => ({
  ...diagram,
  pages: diagram.pages.map(change),
});

describe('the text that is written', () => {
  test.each([
    ['a.sql', SQL],
    ['a.mmd', FLOW],
    ['a.mmd', CALLS],
  ])('is as it was when nothing was changed: %s', async (name, text) => {
    const windows = text.replaceAll('\n', '\r\n');
    expect(writeTold(await readDiagram(text, { name }))).toBe(text);
    expect(writeTold(await readDiagram(windows, { name }))).toBe(windows);
  });
  test('has only what was changed, with the ends of the lines that it had', async () => {
    const diagram = await readDiagram(SQL.replaceAll('\n', '\r\n'), { name: 'a.sql' });
    const { id } = shapeIn(diagram, 'name');
    const next = changed(diagram, (page) => withText(page, id, richOf('title: text')));
    expect(writeTold(next)).toBe(SQL.replace('name', 'title').replaceAll('\n', '\r\n'));
  });
  test('has nothing of places', async () => {
    const diagram = await readDiagram(SQL, { name: 'a.sql' });
    const { id } = shapeIn(diagram, 'orders');
    expect(writeTold(changed(diagram, (page) => moved(page, [id], { x: 500, y: 90 })))).toBe(SQL);
  });
  test('is there only for a drawing that was made of one text', async () => {
    const [flow, more] = [await readDiagram(FLOW), await readDiagram(CALLS)];
    expect(isTold(flow)).toBeTrue();
    const both = { ...flow, pages: [...flow.pages, ...more.pages] };
    expect(isTold(both)).toBeFalse();
    expect(() => writeTold(both)).toThrow(DiagramError);
    const [page] = flow.pages;
    if (page === undefined) throw new Error('no page');
    const bare = { ...flow, pages: [{ ...page, things: page.things.slice(0, 1) }] };
    expect(isTold(bare)).toBeFalse();
  });
});

describe('a text that somebody else changed', () => {
  test('leaves all else at its place and as it looked, also after it was kept', async () => {
    const diagram = await readDiagram(SQL, { name: 'a.sql' });
    const { id } = shapeIn(diagram, 'orders');
    const own = changed(diagram, (page) => {
      const next = moved(page, [id], { x: 500, y: 90 });
      const things = next.things.map((thing): Thing =>
        thing.id === id && thing.kind === 'shape'
          ? { ...thing, look: { ...thing.look, fill: '#ff0000' } }
          : thing,
      );
      const layer = next.things[0]?.id ?? '';
      const note = newShape('note', thingId(layer), { x: 900, y: 0, width: 80, height: 60 });
      return inserted({ ...next, things }, [{ ...note, text: richOf('Ask Bob') }]);
    });
    const kept = await readDiagram(writeDiagram(own));
    const text = `${SQL.replace('name text', 'name text,\n  mail text')}CREATE TABLE shops (id int);\n`;
    const now = withTold(kept, text);
    expect(writeTold(now)).toBe(text);
    const [was, is] = [shapeIn(kept, 'orders'), shapeIn(now, 'orders')];
    expect(is.look.fill).toBe('#ff0000');
    expect(is.id).toBe(was.id);
    expect(shapeIn(now, 'mail')).toBeDefined();
    expect(shapeIn(now, 'shops')).toBeDefined();
    expect(shapeIn(now, 'Ask Bob').box).toEqual(shapeIn(kept, 'Ask Bob').box);
  });
  test('gives the same drawing when it was not changed', async () => {
    const diagram = await readDiagram(FLOW);
    expect(withTold(diagram, FLOW)).toBe(diagram);
    expect(() => withTold(diagram, 'no diagram')).toThrow(DiagramError);
  });
});
