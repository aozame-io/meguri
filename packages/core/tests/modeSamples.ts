/** Shapes that take their words, looks and places from styles. */
import type { ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor, type Editor } from '../src/editor/editor';
import { LOOK, plain, type Diagram, type Shape, type Thing } from '../src/model';
import { thingId, thingIds } from './ids';
import { drawing, get, made } from './stackSamples';

export const says = (id: string, text: string, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [80, 40], {
    parent: thingId('layer'),
    text: [{ text }],
    ...change,
  });
/** Two frames, each with a button and a badge in it. */
const FRAMES: readonly Thing[] = ['one', 'two'].flatMap((id) => [
  made(thingId(id), [300, 200], { parent: thingId('layer'), container: true }),
  says(`${id}-button`, 'Buy', { parent: thingId(id) }),
  says(`${id}-badge`, 'New', { parent: thingId(id), look: { ...LOOK, rounded: true } }),
]);
export const BUTTONS = thingIds('one-button', 'two-button');
export const begun = (diagram: Diagram): Editor =>
  createEditor(diagram, { measure: guessed, onChange: () => undefined, onDraw: () => undefined });
export const commandsOf = (editor: Editor): ReturnType<typeof createCommands> =>
  createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
export const setUp = (things: readonly Thing[] = FRAMES) => {
  const editor = begun(drawing(things));
  const commands = commandsOf(editor);
  const make = (
    part: Parameters<typeof commands.makeStyle>[0],
    ids: readonly ThingId[],
  ): string => {
    editor.select(ids);
    commands.makeStyle(part, part);
    return get(editor.page(), ids[0] ?? '').styled?.[part] ?? '';
  };
  const mode = (name: string): string => {
    commands.addMode(name);
    return commands.styles().mode ?? '';
  };
  return { editor, commands, make, mode };
};
export const wordsOf = (editor: Editor, ...ids: string[]): string[] =>
  ids.map((id) => plain(get(editor.page(), id).text));
export const hiddenOf = (editor: Editor, ...ids: string[]): boolean[] =>
  ids.map((id) => get(editor.page(), id).hidden);
export const fillsOf = (editor: Editor, ...ids: string[]): (string | undefined)[] =>
  ids.map((id) => get(editor.page(), id).look.fill);
