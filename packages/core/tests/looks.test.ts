/** The look of one thing for others, and pages as a whole. */
import { expect, test } from 'bun:test';

import { CommentId, sure } from '../src/brands';
import type { Comment } from '../src/comment';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLine, withLook, withTextLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Thing } from '../src/model';
import { withRadius } from '../src/shapes/corners';
import { diagramFromText } from '../src/written/fromText';
import { thingId, thingIds } from './ids';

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
  const things = (): Thing[] => editor.page().things.filter(({ kind }) => kind !== 'layer');
  const get = (id: string): Exclude<Thing, { kind: 'layer' }> => {
    const found = things().find((thing) => thing.id === id);
    if (found === undefined || found.kind === 'layer') throw new Error(`no ${id}`);
    return found;
  };
  return { editor, commands, things, get, ids: things().map(({ id }) => id) };
}
const flow = () => open(diagramFromText('flowchart LR\n  a --> b\n  b --> c'));

const COMMENT: Comment = {
  id: sure(CommentId, 'c'),
  on: undefined,
  place: { x: 0, y: 0 },
  by: 'Ann',
  at: '2026-01-01T00:00:00.000Z',
  text: 'Here',
  replies: [],
};

test('a shape gives its look to shapes, and of that its line and letters to lines', () => {
  const { editor, commands, get, ids } = flow();
  const [a = '', b = '', , line = ''] = ids;
  editor.edit((page) => withLook(page, [a], { fill: '#ff0000', stroke: '#00ff00', dash: [3] }));
  editor.edit((page) => withTextLook(page, [a], { bold: true, align: 'left' }));
  editor.select(thingIds(a));
  commands.copyLook();
  const { align } = get(line).textLook;
  editor.select(thingIds(b, line));
  commands.pasteLook();
  expect(get(b)).toMatchObject({
    look: { fill: '#ff0000', stroke: '#00ff00', dash: [3] },
    textLook: { bold: true, align: 'left' },
  });
  expect(get(line)).toMatchObject({
    look: { stroke: '#00ff00', dash: [3] },
    textLook: { bold: true, align },
  });
  expect(get(line).look.fill).not.toBe('#ff0000');
  editor.undo();
  expect(get(b).look.fill).not.toBe('#ff0000');
});

test('the corners and the shadow go along, and the usual ones take the place of others', async () => {
  const { editor, commands, get, ids } = flow();
  const [a = '', b = '', c = ''] = ids;
  const shade = { color: '#ff0000', opacity: 0.5, x: 0, y: 8, blur: 12 } as const;
  editor.edit((page) => withLook(page, [a, b, c], { rounded: true, shadow: true }));
  editor.edit((page) => withRadius(withLook(page, [a], { shade }), [a], 7));
  editor.select(thingIds(a));
  commands.copyLook();
  editor.select(thingIds(b));
  commands.pasteLook();
  expect(get(b)).toMatchObject({ look: { shade }, params: { absoluteArcSize: 1, arcSize: 14 } });
  editor.select(thingIds(c));
  commands.copyLook();
  editor.select(thingIds(b));
  commands.pasteLook();
  expect(get(b).look.shade).toBeUndefined();
  expect(get(b)).not.toHaveProperty('params.absoluteArcSize');
  const file = writeDrawio(editor.diagram());
  expect(file.match(/shadowBlur=/gu)).toHaveLength(1);
  expect(file.match(/absoluteArcSize=/gu)).toHaveLength(1);
});

test('a line gives its ends and its way to lines only', () => {
  const { editor, commands, get, ids } = flow();
  const [a = ''] = ids;
  const [first = '', second = ''] = ids.slice(3);
  const end = { head: 'diamond', size: 9, filled: false };
  editor.edit((page) => withLine(page, [first], { end, curved: true, route: 'straight' }));
  editor.select(thingIds(first));
  commands.copyLook();
  editor.select(thingIds(second, a));
  commands.pasteLook();
  expect(get(second)).toMatchObject({ end, curved: true, route: 'straight' });
  expect(get(a)).not.toHaveProperty('end');
});

test('all shapes or all lines are chosen, without those that are locked', () => {
  const { editor, commands, ids } = flow();
  editor.select(ids.slice(0, 1));
  commands.lock();
  commands.selectKind('shape');
  expect(editor.selection()).toEqual(ids.slice(1, 3));
  commands.selectKind('line');
  expect(editor.selection()).toEqual(ids.slice(3));
});

test('a shape is flipped in its place, and back', () => {
  const { editor, commands, get, ids } = flow();
  const [a = ''] = ids;
  editor.select(thingIds(a));
  commands.flip('x');
  expect(get(a)).toMatchObject({ flipX: true, flipY: false });
  commands.flip('x');
  expect(get(a)).toMatchObject({ flipX: false });
});

test.each([
  ['our own', writeDiagram],
  ['.drawio', writeDrawio],
])('a second one of a page has its own things: %s', async (_, write) => {
  // As a file has it, where the layers lie in a cell of their own
  const { editor, commands } = open(
    await readDiagram(write(diagramFromText('flowchart LR\n  a --> b'))),
  );
  editor.edit((page) => ({
    ...page,
    comments: [COMMENT],
  }));
  const [first] = editor.diagram().pages;
  commands.duplicatePage('Two');
  const again = await readDiagram(write(editor.diagram()));
  const [, second] = again.pages;
  if (first === undefined || second === undefined) throw new Error('no pages');
  expect(second.name).toBe('Two');
  expect(second.comments ?? []).toEqual([]);
  expect(second.things).toHaveLength(first.things.length);
  const known = new Set(first.things.map(({ id }) => id));
  expect(second.things.filter(({ id }) => known.has(id))).toEqual([]);
  const own = new Set(second.things.map(({ id }) => id));
  second.things.forEach((thing) => {
    if (thing.kind === 'line') expect(own.has(thingId(thing.from.thing ?? ''))).toBe(true);
  });
});

test('the text of a look: others get what was changed in it, in one step', () => {
  const { editor, commands, get, ids } = flow();
  const [a = '', b = ''] = ids;
  editor.edit((page) => withLook(page, [b], { stroke: '#00ff00' }));
  editor.select(thingIds(a, b));
  commands.setStyleText(`${commands.styleText() ?? ''}\nfillColor=#ff0000;`);
  expect(get(a).look.fill).toBe('#ff0000');
  expect(get(b).look).toMatchObject({ fill: '#ff0000', stroke: '#00ff00' });
  editor.undo();
  expect(get(a).look.fill).not.toBe('#ff0000');
  editor.select([]);
  expect(commands.styleText()).toBeUndefined();
});
