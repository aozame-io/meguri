/** Words and switches as styles, and modes: other values for all styles, in the whole drawing or in one frame. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor, type Editor } from '../src/editor/editor';
import { patched, removed } from '../src/editor/edits';
import { kitFrom } from '../src/editor/kits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { LOOK, plain, type Diagram, type Shape, type Thing } from '../src/model';
import { inEachMode, inMode } from '../src/modes';
import type { Styles } from '../src/style';
import { drawing, get, made } from './stackSamples';

const says = (id: string, text: string, change: Partial<Shape> = {}): Shape =>
  made(id, [80, 40], { parent: 'layer', text: [{ text }], ...change });
/** Two frames, each with a button and a badge in it. */
const FRAMES: readonly Thing[] = ['one', 'two'].flatMap((id) => [
  made(id, [300, 200], { parent: 'layer', container: true }),
  says(`${id}-button`, 'Buy', { parent: id }),
  says(`${id}-badge`, 'New', { parent: id, look: { ...LOOK, rounded: true } }),
]);
const BUTTONS = ['one-button', 'two-button'];
const begun = (diagram: Diagram): Editor =>
  createEditor(diagram, { measure: guessed, onChange: () => undefined, onDraw: () => undefined });
const commandsOf = (editor: Editor): ReturnType<typeof createCommands> =>
  createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
const setUp = (things: readonly Thing[] = FRAMES) => {
  const editor = begun(drawing(things));
  const commands = commandsOf(editor);
  const make = (part: Parameters<typeof commands.makeStyle>[0], ids: readonly string[]): string => {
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
const wordsOf = (editor: Editor, ...ids: string[]): string[] =>
  ids.map((id) => plain(get(editor.page(), id).text));
const hiddenOf = (editor: Editor, ...ids: string[]): boolean[] =>
  ids.map((id) => get(editor.page(), id).hidden);
const fillsOf = (editor: Editor, ...ids: string[]): (string | undefined)[] =>
  ids.map((id) => get(editor.page(), id).look.fill);

describe('words', () => {
  test('are changed once for all that says them', () => {
    const { editor, commands, make } = setUp();
    const id = make('words', BUTTONS);
    commands.changeWordStyle(id, { words: 'Order\nnow' });
    expect(wordsOf(editor, ...BUTTONS, 'one-badge')).toEqual(['Order\nnow', 'Order\nnow', 'New']);
    editor.undo();
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Buy', 'Buy']);
  });
  test('typed by hand they go by the style no longer', () => {
    const { editor, commands, make } = setUp();
    const id = make('words', BUTTONS);
    editor.edit((page) =>
      patched(page, ['one-button'], (thing) => ({ ...thing, text: [{ text: 'Mine' }] })),
    );
    expect(get(editor.page(), 'one-button').styled?.words).toBeUndefined();
    commands.changeWordStyle(id, { words: 'Order' });
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Mine', 'Order']);
  });
  test('given to another shape, it says them and keeps how its text looks', () => {
    const { editor, commands } = setUp([
      says('a', '', { text: [{ text: 'Old ', bold: true }, { text: 'text' }] }),
    ]);
    commands.addWordStyle('Greeting', 'Hello');
    editor.select(['a']);
    commands.applyStyle('words', commands.styles().words?.[0]?.id);
    expect(get(editor.page(), 'a').text).toEqual([{ text: 'Hello', bold: true }]);
    commands.changeWordStyle(commands.styles().words?.[0]?.id ?? '', { words: '' });
    expect(get(editor.page(), 'a').text).toEqual([]);
  });
  test('a shape that fits its text grows with them', () => {
    const { editor, commands, make } = setUp([says('a', 'Hi', { sizing: { width: 'content' } })]);
    const id = make('words', ['a']);
    commands.changeWordStyle(id, { words: 'Hello there' });
    const { width } = get(editor.page(), 'a').box;
    commands.changeWordStyle(id, { words: 'Hello there, all of you out there' });
    expect(get(editor.page(), 'a').box.width).toBeGreaterThan(width);
  });
  test('the look of another shape does not bring its words', () => {
    const { editor, commands, make } = setUp();
    make('words', ['one-button']);
    make('shown', ['one-button']);
    make('fill', ['one-button']);
    commands.copyLook();
    editor.select(['one-badge']);
    commands.pasteLook();
    const { styled, text } = get(editor.page(), 'one-badge');
    expect(plain(text)).toBe('New');
    expect(styled?.words).toBeUndefined();
    expect(styled?.shown).toBeUndefined();
    expect(styled?.fill).toBeDefined();
  });
});

describe('switches', () => {
  test('show and hide all that goes by them', () => {
    const { editor, commands, make } = setUp();
    const id = make('shown', ['one-badge', 'two-badge']);
    commands.changeSwitchStyle(id, { on: false });
    expect(hiddenOf(editor, 'one-badge', 'two-badge', 'one-button')).toEqual([true, true, false]);
    // One that is shown by hand does what it likes from then on
    editor.edit((page) => patched(page, ['one-badge'], (thing) => ({ ...thing, hidden: false })));
    commands.changeSwitchStyle(id, { on: true });
    commands.changeSwitchStyle(id, { on: false });
    expect(hiddenOf(editor, 'one-badge', 'two-badge')).toEqual([false, true]);
    commands.removeStyle(id);
    expect(hiddenOf(editor, 'two-badge')).toEqual([true]);
    expect(get(editor.page(), 'two-badge').styled).toBeUndefined();
  });
});

describe('modes', () => {
  /** Words, a color and a switch, that are other ones in a second mode. */
  const inTwo = () => {
    const all = setUp();
    const { commands, make, mode } = all;
    const words = make('words', BUTTONS);
    const fill = make('fill', BUTTONS);
    const shown = make('shown', ['one-badge', 'two-badge']);
    commands.changeColorStyle(fill, { color: '#ffffff' });
    const other = mode('Other');
    commands.changeWordStyle(words, { words: 'Kaufen' });
    commands.changeColorStyle(fill, { color: '#112233' });
    commands.changeSwitchStyle(shown, { on: false });
    return { ...all, words, fill, shown, other };
  };
  test('have values of their own, and the drawing is shown in one of them', () => {
    const { editor, commands, other } = inTwo();
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Kaufen', 'Kaufen']);
    expect(fillsOf(editor, 'one-button')).toEqual(['#112233']);
    expect(hiddenOf(editor, 'one-badge')).toEqual([true]);
    commands.showMode(undefined);
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Buy', 'Buy']);
    expect(fillsOf(editor, 'one-button')).toEqual(['#ffffff']);
    expect(hiddenOf(editor, 'one-badge')).toEqual([false]);
    commands.showMode(other);
    expect(wordsOf(editor, 'two-button')).toEqual(['Kaufen']);
  });
  test('a frame has one for all that lies in it', () => {
    const { editor, commands, words, other } = inTwo();
    commands.showMode(undefined);
    editor.select(['two']);
    commands.giveMode(other);
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Buy', 'Kaufen']);
    expect(hiddenOf(editor, 'one-badge', 'two-badge')).toEqual([false, true]);
    // Without a mode there is still only one value to change
    commands.changeWordStyle(words, { words: 'Order' });
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Order', 'Kaufen']);
    commands.giveMode(undefined);
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Order', 'Order']);
  });
  test('what goes into another frame, or is pasted there, takes its values', () => {
    const { editor, commands, other } = inTwo();
    commands.showMode(undefined);
    editor.select(['two']);
    commands.giveMode(other);
    editor.edit((page) => patched(page, ['one-button'], (thing) => ({ ...thing, parent: 'two' })));
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    editor.edit((page) => ({
      ...page,
      things: [...page.things, { ...get(page, 'one-button'), id: 'new', parent: 'one' }],
    }));
    expect(wordsOf(editor, 'new')).toEqual(['Buy']);
    expect(get(editor.page(), 'new').styled?.fill).toBeDefined();
  });
  test('a style given in a frame with a mode has the value of that one', () => {
    const { editor, commands, words, other } = inTwo();
    commands.showMode(undefined);
    editor.select(['two']);
    commands.giveMode(other);
    editor.select(['one-badge', 'two-badge']);
    commands.applyStyle('words', words);
    expect(wordsOf(editor, 'one-badge', 'two-badge')).toEqual(['Buy', 'Kaufen']);
  });
  test('a new one begins as the one that is shown, and a deleted one leaves nothing', () => {
    const { editor, commands, words, other, mode } = inTwo();
    const third = mode('Third');
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    commands.changeWordStyle(words, { words: 'Comprar' });
    commands.showMode(other);
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    commands.renameMode(other, 'German');
    expect(commands.styles().modes?.map(({ name }) => name)).toEqual(['German', 'Third']);
    commands.removeMode(other);
    expect(commands.styles().mode).toBeUndefined();
    expect(wordsOf(editor, 'one-button')).toEqual(['Buy']);
    expect(JSON.stringify(editor.diagram().styles)).not.toContain(other);
    commands.showMode(third);
    expect(wordsOf(editor, 'one-button')).toEqual(['Comprar']);
    commands.removeMode(third);
    expect(JSON.stringify(editor.diagram().styles)).not.toContain('Comprar');
    editor.undo();
    expect(wordsOf(editor, 'one-button')).toEqual(['Comprar']);
  });
  test('names are the same in all modes, and lengths and texts have values too', () => {
    const { editor, commands, make, mode } = setUp();
    const radius = make('radius', ['one-badge']);
    const text = make('text', BUTTONS);
    mode('Large');
    commands.changeTextStyle(text, { size: 30 });
    commands.changeLengthStyle(radius, { length: 24 });
    commands.renameStyle(text, 'Label');
    expect(get(editor.page(), 'one-button').textLook.size).toBe(30);
    commands.showMode(undefined);
    expect(get(editor.page(), 'one-button').textLook.size).not.toBe(30);
    expect(commands.styles().texts[0]?.name).toBe('Label');
    expect(commands.styles().lengths?.[0]?.length).not.toBe(24);
  });
  test('a color of a mode does not take the dark one of the others', () => {
    const { commands, fill } = inTwo();
    commands.showMode(undefined);
    commands.changeColorStyle(fill, { dark: '#010101' });
    const styles = commands.styles();
    expect(styles.colors[0]?.dark).toBe('#010101');
    commands.showMode(styles.modes?.[0]?.id);
    expect(commands.styles().colors[0]).toMatchObject({ color: '#112233', dark: undefined });
  });
  test('without any, the styles are the same object', () => {
    const styles: Styles = { colors: [{ id: 'a', name: 'A', color: '#000000' }], texts: [] };
    expect(inMode(styles, 'gone')).toBe(styles);
    const moded = { ...styles, modes: [{ id: 'm', name: 'M' }] };
    expect(inMode(moded, 'm')).toBe(inMode(moded, 'm'));
    expect(inEachMode(moded)).toHaveLength(3);
  });
  test('frames that lie in each other in a circle do not hang it', () => {
    const { editor } = inTwo();
    editor.edit((page) => patched(page, ['two'], (thing) => ({ ...thing, mode: 'gone' })));
    editor.edit((page) => patched(page, ['one'], (thing) => ({ ...thing, parent: 'two' })));
    editor.edit((page) => patched(page, ['two'], (thing) => ({ ...thing, parent: 'one' })));
    expect(editor.page().things.length).toBeGreaterThan(0);
  });
});

describe('files and kits', () => {
  test('keep words, switches and modes', async () => {
    const { editor, commands, make, mode } = setUp();
    const words = make('words', BUTTONS);
    const shown = make('shown', ['one-badge']);
    const fill = make('fill', BUTTONS);
    const other = mode('夜 & day');
    commands.changeWordStyle(words, { words: '"買う"\n<now>' });
    commands.changeSwitchStyle(shown, { on: false });
    commands.changeColorStyle(fill, { color: '#123456', dark: '#abcdef' });
    editor.select(['two']);
    commands.giveMode(other);
    const { styles } = editor.diagram();
    const read = await Promise.all(
      (['drawio', 'json'] as const).map((format) =>
        readDiagram(writeDiagram(editor.diagram(), format)),
      ),
    );
    read.forEach((diagram) => {
      expect(diagram.styles).toEqual(styles);
      const [page] = diagram.pages;
      if (page === undefined) throw new Error('no page');
      expect(get(page, 'two').mode).toBe(other);
      expect(get(page, 'one-button').styled).toMatchObject({ words, fill });
      const again = begun(diagram);
      commandsOf(again).showMode(undefined);
      expect(wordsOf(again, ...BUTTONS)).toEqual(['Buy', '"買う"\n<now>']);
      expect(hiddenOf(again, 'one-badge')).toEqual([false]);
    });
  });
  test('a drawing with a kit still changes its lengths and words', () => {
    const team = setUp([says('button', 'Buy', { component: { name: 'Button' } })]);
    const words = team.make('words', ['button']);
    team.mode('Other');
    team.commands.changeWordStyle(words, { words: 'Kaufen' });
    const kit = kitFrom({ id: 'team', name: 'Team', diagram: team.editor.diagram() });
    // It has the values of the mode that it was in
    expect(kit.styles.words).toMatchObject([{ id: `team/${words}`, words: 'Kaufen' }]);
    expect(kit.styles.modes).toBeUndefined();
    const { editor, commands, make } = setUp();
    editor.editAll((diagram) => ({ ...diagram, kits: [kit] }));
    const own = make('words', BUTTONS);
    const radius = make('radius', ['one-badge']);
    commands.changeWordStyle(own, { words: 'Order' });
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Order', 'Order']);
    commands.changeLengthStyle(radius, { length: 7 });
    expect(get(editor.page(), 'one-badge').styled?.radius).toBe(radius);
    editor.edit((page) => removed(page, ['one']));
    expect(wordsOf(editor, 'two-button')).toEqual(['Order']);
  });
});
