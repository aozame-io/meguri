/** Names that things share, to choose and hide them together. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { thingIds } from './ids';
import { cells, fileOf } from './samples';

function open(diagram: Diagram) {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const ids = editor
    .page()
    .things.filter(({ kind }) => kind !== 'layer')
    .map(({ id }) => id);
  return { editor, commands, ids };
}
const flow = () => open(diagramFromText('flowchart LR\n  a --> b\n  b --> c'));

test('things get a tag, are chosen by it, and lose it', () => {
  const { editor, commands, ids } = flow();
  const [a = '', b = '', c = ''] = ids;
  editor.select(thingIds(a, b));
  commands.putTag('draft', true);
  editor.select(thingIds(b, c));
  commands.putTag('api', true);
  expect(commands.tags()).toEqual([
    { name: 'api', count: 2, hidden: false },
    { name: 'draft', count: 2, hidden: false },
  ]);
  commands.chooseTag('draft');
  expect(editor.selection()).toEqual(thingIds(a, b));
  commands.putTag('draft', false);
  expect(commands.tags().map(({ name }) => name)).toEqual(['api']);
});

test('all with a tag are hidden and shown, and the lines to them go along', () => {
  const { editor, commands, ids } = flow();
  const [a = '', b = '', c = '', ab = '', bc = ''] = ids;
  editor.select(thingIds(a, c));
  commands.putTag('draft', true);
  commands.hideTag('draft', true);
  expect(editor.selection()).toEqual([]);
  expect(commands.tags()).toEqual([{ name: 'draft', count: 2, hidden: true }]);
  const seen = (): string[] =>
    editor.scene().order.flatMap(({ id, kind }) => (kind === 'layer' ? [] : [id]));
  expect(seen()).toEqual([b]);
  commands.chooseTag('draft');
  expect(editor.selection()).toEqual([]);
  commands.hideTag('draft', false);
  expect(seen().toSorted()).toEqual([a, b, c, ab, bc].toSorted());
});

test('files of both forms keep the tags', async () => {
  const cell = (id: string, tags: string): string =>
    `<object id="${id}" label="${id}" tags="${tags}"><mxCell style="html=1;" vertex="1" parent="1"><mxGeometry width="80" height="40" as="geometry"/></mxCell></object>`;
  const diagram = await readDiagram(fileOf(cells(cell('a', 'api  draft') + cell('b', ''))));
  const { editor, commands } = open(diagram);
  expect(editor.page().things.find(({ id }) => id === 'a')?.tags).toEqual(['api', 'draft']);
  // Not touched, it stays as it is written
  expect(writeDiagram(editor.diagram(), 'drawio')).toContain('tags="api  draft"');
  editor.select(thingIds('b'));
  commands.putTag('new', true);
  editor.select(thingIds('a'));
  commands.putTag('api', false);
  const saved = writeDiagram(editor.diagram(), 'drawio');
  expect(saved).toContain('tags="draft"');
  expect(saved).toContain('tags="new"');
  const again = await readDiagram(writeDiagram(editor.diagram(), 'json'));
  expect(
    open(again)
      .commands.tags()
      .map(({ name }) => name),
  ).toEqual(['draft', 'new']);
});
