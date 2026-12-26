/** Files of Mermaid: opened, changed, written, and pasted. */
import { expect, test } from 'bun:test';

import { inserted, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newLine } from '../src/file/fresh';
import { writeMermaid } from '../src/file/mermaid';
import { readDiagram, writeDiagram } from '../src/file/open';
import { endAt, newDiagram, plain, richOf, type Diagram } from '../src/model';
import { isMermaid } from '../src/written/written';
import { open, type Told } from './toldEditor';

const FLOW = `%% The way in
flowchart LR
  %% At the door
  door["Front door"] --> hall{Anyone?}
  hall -- yes --> room
`;
const CALLS = 'sequenceDiagram\n  Shop->>Bank: pay\n';

/** Writes on what is chosen. */
const write = ({ editor }: Pick<Told, 'editor'>, text: string): void => {
  editor.edit((page) => withText(page, editor.selection()[0] ?? '', richOf(text)));
};
test('a file is opened, changed on the page, and written with all else as it was', async () => {
  const editor = open(await readDiagram(new Blob([FLOW])));
  expect(editor.texts()).toEqual(['Front door', 'Anyone?', 'room']);
  expect(writeMermaid(editor.editor.diagram())).toBe(FLOW);

  editor.editor.select([editor.shape('Front door').id]);
  write(editor, 'Back door');
  const saved = await readDiagram(writeDiagram(editor.editor.diagram()));
  expect(writeMermaid(saved)).toBe(FLOW.replace('Front', 'Back'));
});
test('also from a code block of Markdown, with comments and settings before it', async () => {
  const settings = '---\ntitle: Way\n---\n%%{init: {"theme": "dark"}}%%\n';
  const block = `\`\`\`mermaid\n${settings}${FLOW}\`\`\`\n`;
  expect(writeMermaid(await readDiagram(settings + FLOW))).toBe(settings + FLOW);
  expect(writeMermaid(await readDiagram(block))).toBe(block);
});
test('a line that cannot be read is named, and nothing else is taken for Mermaid', async () => {
  const wrong = await readDiagram('flowchart TD\n  a --> b\n  c d').catch(
    (error: unknown) => error,
  );
  expect(wrong).toBeInstanceOf(DiagramError);
  expect(wrong).toHaveProperty('line', 3);
  expect(['{"pages":[]}', '<mxfile/>', 'a,b\n1,2', 'graphs are nice', ''].some(isMermaid)).toBe(
    false,
  );
});

test('any other page becomes a flowchart, which goes the way that its lines do', () => {
  const editor = open();
  const { commands } = editor;
  commands.add('rectangle', { x: 0, y: 0 });
  write(editor, 'Start');
  commands.add('rhombus', { x: 300, y: 20 });
  write(editor, 'Ready?');
  const ends = [endAt(editor.shape('Start').id), endAt(editor.shape('Ready?').id)] as const;
  const line = newLine(editor.editor.layer(), ...ends, 'around');
  editor.editor.edit((page) => inserted(page, [line]));
  const text = writeMermaid(editor.editor.diagram());
  expect(text).toBe('flowchart LR\n  Start --> n1{Ready?}\n');
});
test('an empty page has nothing to write', () => {
  expect(() => writeMermaid(newDiagram())).toThrow(DiagramError);
  expect(() => writeMermaid(newDiagram(), { page: 3 })).toThrow(RangeError);
});
test('a kind that is only read is written as it was, until it is changed', async () => {
  const before = await readDiagram(CALLS);
  expect(writeMermaid(before)).toBe(CALLS);
  const editor = open(before);
  editor.editor.select([editor.shape('Bank').id]);
  write(editor, 'Till');
  const text = writeMermaid(editor.editor.diagram());
  expect([text.startsWith('flowchart '), text.includes('Till')]).toEqual([true, true]);
});

const told = (diagram: Diagram): string[] =>
  diagram.pages.flatMap(({ things }) => things.flatMap((one) => one.told?.text ?? []));
test('a pasted text becomes a diagram that keeps it, below what is there', async () => {
  const { editor, commands, texts, shape } = open();
  commands.add('rectangle', { x: 400, y: 300 });
  write({ editor }, 'Before');
  await commands.paste(FLOW);
  expect(texts()).toEqual(['Before', 'Front door', 'Anyone?', 'room']);
  expect(told(editor.diagram())).toEqual([FLOW]);
  const group = editor.page().things.find((one) => one.told?.text !== undefined);
  const { box } = shape('Before');
  expect(group?.kind === 'shape' && group.box.y).toBeGreaterThanOrEqual(box.y + box.height);
  editor.undo();
  expect(texts()).toEqual(['Before']);
});
test('a text that only begins like one is pasted as the text that it is', async () => {
  const { editor, commands } = open();
  await commands.paste('graph paper, and a pen');
  await commands.paste('sequenceDiagram');
  expect(
    editor.page().things.flatMap((one) => (one.kind === 'shape' ? [plain(one.text)] : [])),
  ).toEqual(['graph paper, and a pen', 'sequenceDiagram']);
});
