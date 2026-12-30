/** An editor without a screen, with a diagram of a text in it. */
import type { Only } from '../src/database/only';
import { loadDesigns } from '../src/designs/later';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { newDiagram, plain, type Diagram, type Line, type Shape } from '../src/model';
import { loadLate } from '../src/more/later';
import { thingIds } from './ids';

// The editor loads these when it opens, and here nobody waits for that
await Promise.all([loadLate(), loadDesigns()]);

export type Told = ReturnType<typeof open>;
export function open(diagram: Diagram = newDiagram(), only?: Only) {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
    only: () => only,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
    only: () => only,
  });
  const things = () => editor.page().things;
  const shape = (text: string): Shape => {
    const found = things().find((one) => one.kind === 'shape' && plain(one.text) === text);
    if (found?.kind !== 'shape') throw new Error(`no shape ${text}`);
    return found;
  };
  const lines = (): Line[] => things().filter((one) => one.kind === 'line');
  const texts = (): string[] =>
    things().flatMap((one) =>
      one.kind === 'shape' && one.shape !== 'group' ? [plain(one.text)] : [],
    );
  const joins = (): string[] => {
    const named = (id: string | undefined): string =>
      plain(things().find((one) => one.id === id)?.text ?? []);
    return lines().map(({ from, to }) => `${named(from.thing)}>${named(to.thing)}`);
  };
  /** The line between two shapes, by what they say. */
  const line = (from: string, to: string): Line => {
    const found = lines().find(
      (one) => one.from.thing === shape(from).id && one.to.thing === shape(to).id,
    );
    if (found === undefined) throw new Error(`no line from ${from} to ${to}`);
    return found;
  };
  /** The text of the group, whatever is chosen. */
  const text = (): string => {
    const group = things().find((one) => one.told?.text !== undefined);
    const before = editor.selection();
    editor.select(thingIds(group?.id ?? ''));
    const now = commands.told()?.told?.text ?? '';
    editor.select(before);
    return now;
  };
  return { editor, commands, things, shape, line, lines, texts, joins, text };
}
export function told(text: string) {
  const all = open();
  all.commands.tell(text);
  return all;
}
