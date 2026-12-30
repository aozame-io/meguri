/** Words and switches as styles, and modes: other values for all styles, in the whole drawing or in one frame. */
import { describe, expect, test } from 'bun:test';

import { patched } from '../src/editor/edits';
import { plain } from '../src/model';
import { thingIds } from './ids';
import { says, BUTTONS, setUp, wordsOf, hiddenOf } from './modeSamples';
import { get } from './stackSamples';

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
    editor.select(thingIds('a'));
    commands.applyStyle('words', commands.styles().words?.[0]?.id);
    expect(get(editor.page(), 'a').text).toEqual([{ text: 'Hello', bold: true }]);
    commands.changeWordStyle(commands.styles().words?.[0]?.id ?? '', { words: '' });
    expect(get(editor.page(), 'a').text).toEqual([]);
  });
  test('a shape that fits its text grows with them', () => {
    const { editor, commands, make } = setUp([says('a', 'Hi', { sizing: { width: 'content' } })]);
    const id = make('words', thingIds('a'));
    commands.changeWordStyle(id, { words: 'Hello there' });
    const { width } = get(editor.page(), 'a').box;
    commands.changeWordStyle(id, { words: 'Hello there, all of you out there' });
    expect(get(editor.page(), 'a').box.width).toBeGreaterThan(width);
  });
  test('the look of another shape does not bring its words', () => {
    const { editor, commands, make } = setUp();
    make('words', thingIds('one-button'));
    make('shown', thingIds('one-button'));
    make('fill', thingIds('one-button'));
    commands.copyLook();
    editor.select(thingIds('one-badge'));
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
    const id = make('shown', thingIds('one-badge', 'two-badge'));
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
