/** The text of a diagram that is typed beside the drawing. */
import { expect, test } from 'bun:test';

import { moved, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { writeMermaid } from '../src/file/mermaid';
import { richOf } from '../src/model';
import { thingId } from './ids';
import { open, told, type Told } from './toldEditor';

const FLOW = 'flowchart LR\n  door --> hall';
const groupOf = ({ things }: Told): string =>
  things().find((one) => one.told?.text !== undefined)?.id ?? '';

test('all that is typed at a time is one step, and what is half typed loses nothing', () => {
  const all = told(FLOW);
  const { editor, commands, shape, texts } = all;
  const door = shape('door').id;
  editor.edit((page) => moved(page, [door], { x: -100, y: 70 }));
  const box = editor.bounds([door]);
  const group = groupOf(all);

  commands.write(thingId(group), 'flowchart LR\n  doo --> hall');
  expect(texts()).toEqual(['doo', 'hall']);
  expect(() => commands.write(thingId(group), 'flowchart LR\n  doo -')).toThrow(DiagramError);
  commands.write(thingId(group), 'flowchart LR\n  door --> hall --> room');
  expect(texts()).toEqual(['door', 'hall', 'room']);
  expect([shape('door').id, editor.bounds([door])]).toEqual([door, box]);
  commands.endWriting();
  commands.write(thingId(group), 'flowchart LR\n  door --> hall --> attic');

  editor.undo();
  expect(texts()).toEqual(['door', 'hall', 'room']);
  editor.undo();
  expect(all.text()).toBe(FLOW);
  expect(editor.bounds([door])).toEqual(box);
});
test('what is changed on the page in between stays', () => {
  const all = told(FLOW);
  const { editor, commands, shape } = all;
  commands.write(thingId(groupOf(all)), `${FLOW} --> room`);
  editor.edit((page) => withText(page, shape('hall').id, richOf('Hall')));
  const now = commands.toldHere()?.told?.text ?? '';
  expect(now).toContain('hall[Hall]');
  commands.write(thingId(groupOf(all)), `${now} --> attic`);
  expect(all.texts()).toEqual(['door', 'Hall', 'room', 'attic']);
});
test('what grows out of sight is brought back, unless only a part of it was in sight', () => {
  const all = told(FLOW);
  const { editor, commands } = all;
  commands.fit();
  const { view } = editor.state();
  const long = `${FLOW} --> ${'a b c d e f g h'.replaceAll(' ', ' --> ')}`;
  commands.write(thingId(groupOf(all)), long);
  expect(editor.state().view.scale).toBeLessThan(view.scale);
  commands.zoomTo(4);
  const near = editor.state().view;
  commands.write(thingId(groupOf(all)), `${long} --> i`);
  expect(editor.state().view).toEqual(near);
});
test('the only one on the page needs not be chosen', () => {
  const { editor, commands } = told(FLOW);
  editor.select([]);
  expect(commands.toldHere()?.told?.text).toBe(FLOW);
  commands.tell('graph TD\n  other');
  expect(commands.toldHere()?.told?.text).toBe('graph TD\n  other');
  editor.select([]);
  expect(commands.toldHere()).toBeUndefined();
});
test('a page that was drawn by hand gets a text, and stays as it looks', () => {
  const all = open();
  const { editor, commands, shape, things } = all;
  expect(() => commands.makeTold()).toThrow(DiagramError);
  commands.add('rectangle', { x: 100, y: 100 });
  editor.edit((page) => withText(page, editor.selection()[0] ?? '', richOf('One')));
  commands.continue('s');
  editor.edit((page) => withText(page, editor.selection()[0] ?? '', richOf('Two')));
  const places = (): unknown[] => ['One', 'Two'].map((text) => editor.bounds([shape(text).id]));
  const before = places();
  commands.makeTold();
  expect(places()).toEqual(before);
  expect(all.text()).toBe('flowchart TD\n  One --> Two');
  commands.write(thingId(groupOf(all)), 'flowchart TD\n  One --> Two --> Three');
  expect(all.texts()).toEqual(['One', 'Two', 'Three']);
  expect(places()).toEqual(before);
  expect(writeMermaid(editor.diagram())).toBe('flowchart TD\n  One --> Two --> Three\n');
  editor.undo();
  editor.undo();
  expect(things().filter(({ kind }) => kind === 'shape')).toHaveLength(2);
});
