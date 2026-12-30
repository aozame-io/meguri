/** Lines between rows of tables that stand over each other, and where lines turn. */
import { expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { orthogonal } from '../src/lines/orthogonal';
import { plain } from '../src/model';
import { open } from './toldEditor';

test('a table that points at itself gets a line around its right side', () => {
  const { editor, commands } = open();
  commands.tell(`erDiagram
    FOLDER {
      int id PK
      int parent_id FK
    }
    FOLDER ||--o{ FOLDER : holds`);
  const table = editor
    .page()
    .things.find((thing) => thing.kind === 'shape' && plain(thing.text) === 'FOLDER');
  const line = editor.page().things.find((thing) => thing.kind === 'line');
  if (table?.kind !== 'shape' || line === undefined) throw new Error('nothing was drawn');
  const route =
    sceneOf(editor.page(), { measure: guessed, live: false }).lines.get(line.id)?.points ?? [];
  const right = table.box.x + table.box.width;
  expect(route.length).toBeGreaterThanOrEqual(4);
  expect(route.every(({ x }) => x >= right - 0.01)).toBe(true);
});
test('a line turns in the middle between two boxes, not at the edge of one', () => {
  const from = {
    exits: [{ point: { x: 100, y: 20 }, way: 'e' }],
    box: { x: 0, y: 0, width: 100, height: 40 },
  } as const;
  const to = {
    exits: [{ point: { x: 200, y: 220 }, way: 'w' }],
    box: { x: 200, y: 200, width: 100, height: 40 },
  } as const;
  const turns = orthogonal(from, to).slice(1, -1);
  expect(turns.map(({ x }) => x)).toEqual([150, 150]);
});
