/** Soft colors for what is new, and only where nobody chose a color. */
import { expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { withText } from '../src/editor/edits';
import { readDrawio } from '../src/file/read';
import { diagramFromText, writeDrawio, type Diagram } from '../src/index';
import { newDiagram, richOf, type Shape } from '../src/model';
import { thingId } from './ids';
import { open } from './toldEditor';

const FLOW = 'flowchart LR\n  door{door} --> hall[(hall)] --> room';
const softly = (diagram: Diagram = newDiagram()) => {
  const all = open(diagram);
  all.editor.set({ soft: true });
  return all;
};
const colors = ({ look }: Pick<Shape, 'look'>): string[] => [look.fill ?? '', look.stroke ?? ''];
const [BLACK_ON_WHITE, STEP] = [
  ['#ffffff', '#000000'],
  ['#eef0fe', '#6669c9'],
];

test('a drawing from a text gets a color for each kind, and its text gets nothing', () => {
  const { commands, editor, shape, line, text } = softly();
  commands.tell(FLOW);
  expect(['door', 'hall', 'room'].map((name) => colors(shape(name)))).toEqual([
    ['#fef6e0', '#a06d1c'],
    ['#e7f6ee', '#3d8a63'],
    STEP,
  ]);
  expect(line('door', 'hall').look.stroke).toBe(sure(Color, '#5f6b7d'));
  expect(text()).toBe(FLOW);
  editor.edit((page) => withText(page, shape('room').id, richOf('Room')));
  expect(text()).toContain('Room');
  expect(text()).not.toMatch(/style|class|#/iu);
});
test('what is written into the text later looks as the rest', () => {
  const { commands, shape, things } = softly();
  commands.tell(FLOW);
  const group = things().find((one) => one.told !== undefined)?.id ?? '';
  commands.write(thingId(group), `${FLOW} --> attic`);
  expect(colors(shape('attic'))).toEqual(STEP);
});
test('what becomes another kind of thing gets the color of that', () => {
  const { commands, editor, shape, things } = softly();
  commands.tell(FLOW);
  const reform = (name: string, form: string): string[] => {
    editor.select([shape(name).id]);
    commands.reform(form);
    return colors(shape(name));
  };
  expect(reform('room', 'rhombus')).toEqual(['#fef6e0', '#a06d1c']);
  expect(reform('room', 'cylinder')).toEqual(['#e7f6ee', '#3d8a63']);
  expect(reform('room', 'rectangle')).toEqual(STEP);
  const group = things().find((one) => one.told?.text !== undefined)?.id ?? '';
  const write = (text: string): void => commands.write(thingId(group), text);
  write(FLOW.replace('door{door}', 'door[door]'));
  expect(colors(shape('door'))).toEqual(STEP);
  write(`${FLOW}\n  style door fill:#ff0000`);
  expect(colors(shape('door'))[0]).toBe('#ff0000');
});
test('a color that somebody chose stays with another form', () => {
  const { commands, editor, shape } = softly();
  commands.tell(`${FLOW}\n  style room fill:#ff0000,stroke:#00ff00`);
  editor.select([shape('room').id]);
  commands.reform('rhombus');
  expect(colors(shape('room'))).toEqual(['#ff0000', '#00ff00']);
});
test('colors that the text gives stay, and are still in it', () => {
  const { commands, shape, text } = softly();
  const own = `${FLOW}\n  style room fill:#ff0000,stroke:#00ff00`;
  commands.tell(own);
  expect(colors(shape('room'))).toEqual(['#ff0000', '#00ff00']);
  expect(text()).toBe(own);
});
test('a new shape looks as the drawing does, and an empty one asks the app', () => {
  const { commands, editor, things } = softly();
  const added = (): string[] => {
    commands.addToMiddle('rectangle');
    const last = things().findLast((one) => one.kind === 'shape');
    return last?.kind === 'shape' ? colors(last) : [];
  };
  expect(added()).toEqual(STEP);
  editor.set({ soft: false });
  expect(added()).toEqual(STEP);
  commands.setSoft(false);
  expect(commands.isSoft()).toBe(false);
  expect(things().every((one) => one.kind !== 'shape' || one.look.fill === '#ffffff')).toBe(true);
  editor.set({ soft: true });
  expect(added()).toEqual(BLACK_ON_WHITE);
});
test('a template with colors of its own keeps all of them', () => {
  const { commands, shape } = softly();
  const { pages } = diagramFromText(`${FLOW}\n  style room fill:#ff0000,stroke:#00ff00`);
  const things = (pages[0]?.things ?? []).filter((one) => one.told === undefined);
  commands.stampBelow(things);
  expect(['door', 'room'].map((name) => colors(shape(name)))).toEqual([
    BLACK_ON_WHITE,
    ['#ff0000', '#00ff00'],
  ]);
});
test('a drawing of a file stays as it is', async () => {
  const file = writeDrawio(diagramFromText(FLOW));
  const { commands, editor, things } = softly(await readDrawio(file));
  expect(commands.isSoft()).toBe(false);
  commands.tell('flowchart LR\n  a --> b');
  expect(things().some((one) => one.kind === 'shape' && one.look.fill === '#eef0fe')).toBe(false);
  editor.undo();
  expect(writeDrawio(editor.diagram())).toBe(file);
});
test('the switch leaves chosen colors alone, both ways, as one step', () => {
  const { commands, editor, shape } = open(
    diagramFromText(`${FLOW}\n  style room fill:#ff0000,stroke:#00ff00`),
  );
  commands.setSoft(true);
  expect([colors(shape('door')), colors(shape('room'))]).toEqual([
    ['#fef6e0', '#a06d1c'],
    ['#ff0000', '#00ff00'],
  ]);
  editor.undo();
  expect(colors(shape('door'))).toEqual(BLACK_ON_WHITE);
  commands.setSoft(true);
  commands.setSoft(false);
  expect([colors(shape('door')), colors(shape('room'))]).toEqual([
    BLACK_ON_WHITE,
    ['#ff0000', '#00ff00'],
  ]);
});
test('there is no switch where it would change nothing', () => {
  const chosen = open(diagramFromText('flowchart LR\n  a\n  style a fill:#ff0000,stroke:#00ff00'));
  expect(chosen.commands.isSoft()).toBeUndefined();
  expect(softly({ ...newDiagram(), format: 'drawio' }).commands.isSoft()).toBeUndefined();
});
