/** Modes with values of their own, and what files and kits keep of them. */
import { describe, expect, test } from 'bun:test';

import { ModeId, StyleId, sure } from '../src/brands';
import { patched, removed } from '../src/editor/edits';
import { kitFrom } from '../src/editor/kits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { inEachMode, inMode } from '../src/modes';
import type { Styles } from '../src/style';
import { thingId, thingIds } from './ids';
import { says, BUTTONS, begun, commandsOf, setUp, wordsOf, hiddenOf, fillsOf } from './modeSamples';
import { get } from './stackSamples';

describe('modes', () => {
  /** Words, a color and a switch, that are other ones in a second mode. */
  const inTwo = () => {
    const all = setUp();
    const { commands, make, mode } = all;
    const words = make('words', BUTTONS);
    const fill = make('fill', BUTTONS);
    const shown = make('shown', thingIds('one-badge', 'two-badge'));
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
    commands.showMode(sure(ModeId, other));
    expect(wordsOf(editor, 'two-button')).toEqual(['Kaufen']);
  });
  test('a frame has one for all that lies in it', () => {
    const { editor, commands, words, other } = inTwo();
    commands.showMode(undefined);
    editor.select(thingIds('two'));
    commands.giveMode(sure(ModeId, other));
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
    editor.select(thingIds('two'));
    commands.giveMode(sure(ModeId, other));
    editor.edit((page) =>
      patched(page, ['one-button'], (thing) => ({ ...thing, parent: thingId('two') })),
    );
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    editor.edit((page) => ({
      ...page,
      things: [
        ...page.things,
        { ...get(page, 'one-button'), id: thingId('new'), parent: thingId('one') },
      ],
    }));
    expect(wordsOf(editor, 'new')).toEqual(['Buy']);
    expect(get(editor.page(), 'new').styled?.fill).toBeDefined();
  });
  test('a style given in a frame with a mode has the value of that one', () => {
    const { editor, commands, words, other } = inTwo();
    commands.showMode(undefined);
    editor.select(thingIds('two'));
    commands.giveMode(sure(ModeId, other));
    editor.select(thingIds('one-badge', 'two-badge'));
    commands.applyStyle('words', sure(StyleId, words));
    expect(wordsOf(editor, 'one-badge', 'two-badge')).toEqual(['Buy', 'Kaufen']);
  });
  test('a new one begins as the one that is shown, and a deleted one leaves nothing', () => {
    const { editor, commands, words, other, mode } = inTwo();
    const third = mode('Third');
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    commands.changeWordStyle(words, { words: 'Comprar' });
    commands.showMode(sure(ModeId, other));
    expect(wordsOf(editor, 'one-button')).toEqual(['Kaufen']);
    commands.renameMode(sure(ModeId, other), 'German');
    expect(commands.styles().modes?.map(({ name }) => name)).toEqual(['German', 'Third']);
    commands.removeMode(sure(ModeId, other));
    expect(commands.styles().mode).toBeUndefined();
    expect(wordsOf(editor, 'one-button')).toEqual(['Buy']);
    expect(JSON.stringify(editor.diagram().styles)).not.toContain(other);
    commands.showMode(sure(ModeId, third));
    expect(wordsOf(editor, 'one-button')).toEqual(['Comprar']);
    commands.removeMode(sure(ModeId, third));
    expect(JSON.stringify(editor.diagram().styles)).not.toContain('Comprar');
    editor.undo();
    expect(wordsOf(editor, 'one-button')).toEqual(['Comprar']);
  });
  test('names are the same in all modes, and lengths and texts have values too', () => {
    const { editor, commands, make, mode } = setUp();
    const radius = make('radius', thingIds('one-badge'));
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
    const styles: Styles = {
      colors: [{ id: sure(StyleId, 'a'), name: 'A', color: '#000000' }],
      texts: [],
    };
    expect(inMode(styles, sure(ModeId, 'gone'))).toBe(styles);
    const moded = { ...styles, modes: [{ id: sure(ModeId, 'm'), name: 'M' }] };
    expect(inMode(moded, sure(ModeId, 'm'))).toBe(inMode(moded, sure(ModeId, 'm')));
    expect(inEachMode(moded)).toHaveLength(3);
  });
  test('frames that lie in each other in a circle do not hang it', () => {
    const { editor } = inTwo();
    editor.edit((page) =>
      patched(page, ['two'], (thing) => ({ ...thing, mode: sure(ModeId, 'gone') })),
    );
    editor.edit((page) =>
      patched(page, ['one'], (thing) => ({ ...thing, parent: thingId('two') })),
    );
    editor.edit((page) =>
      patched(page, ['two'], (thing) => ({ ...thing, parent: thingId('one') })),
    );
    expect(editor.page().things.length).toBeGreaterThan(0);
  });
});

describe('files and kits', () => {
  test('keep words, switches and modes', async () => {
    const { editor, commands, make, mode } = setUp();
    const words = make('words', BUTTONS);
    const shown = make('shown', thingIds('one-badge'));
    const fill = make('fill', BUTTONS);
    const other = mode('夜 & day');
    commands.changeWordStyle(words, { words: '"買う"\n<now>' });
    commands.changeSwitchStyle(shown, { on: false });
    commands.changeColorStyle(fill, { color: '#123456', dark: '#abcdef' });
    editor.select(thingIds('two'));
    commands.giveMode(sure(ModeId, other));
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
      expect(get(page, 'two').mode).toBe(sure(ModeId, other));
      expect(get(page, 'one-button').styled).toMatchObject({ words, fill });
      const again = begun(diagram);
      commandsOf(again).showMode(undefined);
      expect(wordsOf(again, ...BUTTONS)).toEqual(['Buy', '"買う"\n<now>']);
      expect(hiddenOf(again, 'one-badge')).toEqual([false]);
    });
  });
  test('a drawing with a kit still changes its lengths and words', () => {
    const team = setUp([says('button', 'Buy', { component: { name: 'Button' } })]);
    const words = team.make('words', thingIds('button'));
    team.mode('Other');
    team.commands.changeWordStyle(words, { words: 'Kaufen' });
    const kit = kitFrom({ id: 'team', name: 'Team', diagram: team.editor.diagram() });
    // It has the values of the mode that it was in
    expect(kit.styles.words).toMatchObject([{ id: `team/${words}`, words: 'Kaufen' }]);
    expect(kit.styles.modes).toBeUndefined();
    const { editor, commands, make } = setUp();
    editor.editAll((diagram) => ({ ...diagram, kits: [kit] }));
    const own = make('words', BUTTONS);
    const radius = make('radius', thingIds('one-badge'));
    commands.changeWordStyle(own, { words: 'Order' });
    expect(wordsOf(editor, ...BUTTONS)).toEqual(['Order', 'Order']);
    commands.changeLengthStyle(radius, { length: 7 });
    expect(get(editor.page(), 'one-badge').styled?.radius).toBe(sure(StyleId, radius));
    editor.edit((page) => removed(page, thingIds('one')));
    expect(wordsOf(editor, 'two-button')).toEqual(['Order']);
  });
});
