/** Forms as drawings: made from fields, changed in the editor, and read as data again. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { rehomed } from '../src/editor/containers';
import { createEditor } from '../src/editor/editor';
import { meant } from '../src/editor/picking';
import { formIn } from '../src/form/paper';
import {
  type Diagram,
  diagramFromForm,
  DiagramError,
  type FormDraft,
  formOf,
  readDiagram,
  type StepKind,
  writeDiagram,
  writeDrawio,
} from '../src/index';
import { stepStamp } from '../src/internal';
import { thingId, thingIds } from './ids';

const size = { width: 100, height: 60 };
const steps: StepKind[] = [
  { name: 'text', title: 'Text', size, data: { hint: '' } },
  { name: 'long', title: 'Long text', size: { width: 100, height: 120 }, span: 2 },
];
const DRAFT: FormDraft = [
  { id: 'a', kind: 'text', text: 'Name', data: { hint: 'In full' } },
  { id: 'b', kind: 'text' },
  { id: 'c', kind: 'long' },
];
const made = diagramFromForm(DRAFT, { steps, columns: 2, width: 600 });
const nothing = (): void => undefined;
function open(diagram: Diagram) {
  const editor = createEditor(diagram, { measure: guessed, onChange: nothing, onDraw: nothing });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: nothing,
    workflow: () => ({ steps }),
  });
  const ids = (): string[] => formOf(editor.diagram()).fields.map(({ id }) => id);
  return { editor, commands, ids };
}

test('fields stand in the columns of the form, and come back as data', () => {
  const { columns, fields } = formOf(made);
  expect(columns).toBe(2);
  expect(fields.map(({ id, text, span, box }) => ({ id, text, span, ...box }))).toEqual([
    { id: 'a', text: 'Name', span: 1, x: 24, y: 24, width: 268, height: 60 },
    { id: 'b', text: 'Text', span: 1, x: 308, y: 24, width: 268, height: 60 },
    { id: 'c', text: 'Long text', span: 2, x: 24, y: 100, width: 552, height: 120 },
  ]);
  expect(fields.map(({ data }) => data)).toEqual([{ hint: 'In full' }, { hint: '' }, {}]);
});

test('a form is the same after it was saved, in both kinds of files', async () => {
  const files = await Promise.all([writeDiagram, writeDrawio].map((to) => readDiagram(to(made))));
  files.forEach((file) => {
    expect(formOf(file)).toEqual(formOf(made));
  });
});

test('what a form cannot be made of is said', () => {
  const twice = [DRAFT[0], DRAFT[0]].filter((field) => field !== undefined);
  expect(() => diagramFromForm(twice, { steps })).toThrow(DiagramError);
  expect(() => formOf(made, 1)).toThrow(RangeError);
});

test('a new field comes behind the chosen one, or last', () => {
  const { editor, commands, ids } = open(made);
  expect(commands.addStep('text')).toBe(true);
  const [last = ''] = editor.selection();
  expect(ids()).toEqual(['a', 'b', 'c', last]);
  editor.select(thingIds('a'));
  commands.addStep('long');
  const [second = ''] = editor.selection();
  expect(ids()).toEqual(['a', second, 'b', 'c', last]);
  expect(formOf(editor.diagram()).fields[1]).toMatchObject({ span: 2, box: { width: 552 } });
  expect(commands.addStep('photo')).toBe(false);
});

test('the first field of an empty form has room, and is as wide as the form', () => {
  const { editor, commands } = open(diagramFromForm([], { steps }));
  expect(formOf(editor.diagram())).toEqual({ columns: 1, fields: [] });
  commands.addStep('text');
  expect(formOf(editor.diagram()).fields).toMatchObject([
    { kind: 'text', span: 1, box: { x: 24, y: 24, width: 552, height: 60 } },
  ]);
});

test('a field gets wider with its span', () => {
  const { editor, commands } = open(made);
  commands.changeStep('a', { span: 2 });
  expect(formOf(editor.diagram()).fields[0]).toMatchObject({ span: 2, box: { width: 552 } });
  expect(formOf(editor.diagram()).fields[1]?.box.y).toBe(100);
});

test('the paper of a form is not chosen, so it is not deleted with its fields', () => {
  const { editor, commands, ids } = open(made);
  const paper = formIn(editor.page())?.id ?? '';
  expect(meant(editor.scene(), thingId(paper), [])).toBeUndefined();
  commands.selectAll();
  expect(editor.selection()).toEqual(thingIds('a', 'b', 'c'));
  commands.remove();
  expect(ids()).toEqual([]);
  expect(formIn(editor.page())?.id).toBe(thingId(paper));
});

test('a field beside the paper is still one of the form, as the last', () => {
  const { editor, ids } = open(made);
  editor.edit((page) => rehomed(page, thingIds('a'), undefined));
  expect(ids()).toEqual(['b', 'c', 'a']);
});

test('a field goes before or behind one that is as wide as the form, by the half that it is let go on', () => {
  const at = (y: number): string[] => {
    const { commands, editor, ids } = open(made);
    commands.add(stepStamp({ name: 'text', title: 'New', size }, guessed), { x: 500, y });
    const [id] = editor.selection();
    return ids().map((one) => (one === id ? 'new' : one));
  };
  expect(at(110)).toEqual(['a', 'b', 'new', 'c']);
  expect(at(210)).toEqual(['a', 'b', 'c', 'new']);
});

test('the arrow keys move a field on in the order, down and up too', () => {
  const { editor, commands, ids } = open(made);
  editor.select(thingIds('a'));
  commands.nudge({ x: 0, y: 10 });
  expect(ids()).toEqual(['b', 'a', 'c']);
  commands.nudge({ x: 0, y: -10 });
  expect(ids()).toEqual(['a', 'b', 'c']);
});

test('the form gets other columns, and a wider field goes over all of them', () => {
  const { editor, commands } = open(made);
  expect(commands.formColumns()).toBe(2);
  commands.changeFormColumns(1);
  expect(formOf(editor.diagram())).toMatchObject({
    columns: 1,
    fields: [{ box: { width: 552 } }, { box: { width: 552 } }, { span: 1, box: { width: 552 } }],
  });
  editor.undo();
  expect(formOf(editor.diagram()).columns).toBe(2);
  commands.changeFormColumns(Number.NaN);
  expect(commands.formColumns()).toBe(2);
});

test('the grid is hidden and gets another size, both to be undone and in the file', async () => {
  const { editor, commands } = open(made);
  commands.changeGrid({ shown: false });
  commands.changeGrid({ size: 4 });
  commands.changeGrid({ size: 40 });
  expect(commands.grid()).toEqual({ shown: false, size: 40 });
  const again = await readDiagram(writeDiagram(editor.diagram()));
  expect(again.pages[0]).toMatchObject({ grid: false, gridSize: 40 });
  editor.undo();
  expect(commands.grid()).toEqual({ shown: false, size: 10 });
  editor.undo();
  expect(commands.grid()).toEqual({ shown: true, size: 10 });
  commands.changeGrid({ size: Number.NaN });
  commands.changeGrid({ size: 0 });
  expect(commands.grid().size).toBe(1);
});
