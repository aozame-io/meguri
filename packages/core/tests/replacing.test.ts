/** Other words in the place of those that were found. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { replaced } from '../src/editor/replacing';
import { readDrawio } from '../src/file/read';
import { plain, richOf, type RichText } from '../src/model';
import { thingId } from './ids';
import { cells, fileOf, vertex } from './samples';

const changed = (text: string, words: string, by: string): string =>
  plain(replaced(richOf(text), words, by));

describe('in one text', () => {
  test('every time, whatever the case, the width and the spaces', () => {
    expect(changed('An Email, an email', 'EMAIL', 'letter')).toBe('An letter, an letter');
    expect(changed('ＥＭＡＩＬ一覧', 'email', 'メール')).toBe('メール一覧');
    expect(changed('ｶﾞｲﾄﾞを読む', 'ガイド', '本')).toBe('本を読む');
    expect(changed('one  \n two three', 'one two', '1')).toBe('1 three');
    expect(changed('aaa', 'aa', 'b')).toBe('ba');
  });
  test('with what the search does not take for other letters left alone', () => {
    const text = richOf('㍿ and 👩‍👩‍👧');
    expect(replaced(text, '会社', 'x')).toBe(text);
    expect(replaced(text, ' ', 'x')).toBe(text);
    expect(changed('㍿ and', '株式会社', 'Co.')).toBe('Co. and');
    expect(changed('$1 costs', '$1', '$& more')).toBe('$& more costs');
  });
  test('the looks of the letters stay, and nothing may be put there', () => {
    const text: RichText = [{ text: 'send an ' }, { text: 'em', bold: true }, { text: 'ail now' }];
    expect(replaced(text, 'email', 'letter')).toEqual([
      { text: 'send an ' },
      { text: 'letter', bold: true },
      { text: ' now' },
    ]);
    expect(plain(replaced(text, 'send an email', ''))).toBe(' now');
    expect(replaced(richOf('all'), 'all', '')).toEqual([]);
  });
});

test('on all pages in one step, and never what is locked', async () => {
  const at = 'width="100" height="40"';
  const editor = createEditor(
    await readDrawio(
      fileOf(
        cells(vertex('a', 'Send mail', '', at) + vertex('k', 'Locked mail', 'locked=1;', at)),
        cells(vertex('c', 'Mail list', '', at)),
      ),
    ),
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const texts = (): string[] =>
    editor
      .diagram()
      .pages.flatMap(({ things }) => things)
      .filter(({ kind }) => kind !== 'layer')
      .map(({ text }) => plain(text));
  const before = texts();
  expect(commands.replaceAll('mail', 'post')).toBe(2);
  expect(texts()).toEqual(['Send post', 'Locked mail', 'post list']);
  editor.undo();
  expect(texts()).toEqual(before);
  const { id: page = '' } = editor.diagram().pages[1] ?? {};
  expect(commands.replaceIn({ page, id: thingId('c') }, 'mail', 'post')).toBe(1);
  expect(texts()).toEqual(['Send mail', 'Locked mail', 'post list']);
  editor.set({ fixed: true });
  expect(commands.replaceAll('mail', 'post')).toBe(0);
});
