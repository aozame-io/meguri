/** Files of SQL, which are opened as their tables. */
import { expect, test } from 'bun:test';

import { DiagramError } from '../src/file/error';
import { readDiagram, writeDiagram } from '../src/file/open';
import { diagramFromText } from '../src/written/fromText';
import { open } from './toldEditor';

const SHOP = `-- The shop
CREATE TABLE users (id bigint PRIMARY KEY);
CREATE TABLE orders (id bigint, user_id bigint REFERENCES users (id));
`;
const fileOf = (text: string): File => new File([text], 'schema.sql');

test('a file of SQL becomes tables that keep its text', async () => {
  const diagram = await readDiagram(fileOf(`\uFEFF${SHOP}`));
  const { shape, things, lines } = open(diagram);
  expect(shape('orders').shape).toBe('swimlane');
  expect(lines()).toHaveLength(1);
  const saved = await readDiagram(writeDiagram(diagram));
  expect(open(saved).things()).toEqual(things());
  expect(JSON.stringify(things())).toContain('-- The shop');
});
test('one without a table is no drawing', async () => {
  const opened = readDiagram(fileOf('INSERT INTO users VALUES (1);'));
  await expect(opened).rejects.toBeInstanceOf(DiagramError);
});
test('SQL as the words of a shape does not make a drawing a file of SQL', async () => {
  const drawn = writeDiagram(
    diagramFromText('graph TD\n  a["CREATE TABLE users (id int)"]'),
    'drawio',
  );
  expect(open(await readDiagram(drawn)).texts()).toEqual(['CREATE TABLE users (id int)']);
});
