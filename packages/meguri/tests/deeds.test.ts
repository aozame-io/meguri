/** The part of the panel that says what a shape does while the screens are tried, and when. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { ModeId, StyleId, sure } from '../../core/src/brands';
import { newLine } from '../../core/src/file/fresh';
import { endAt, type Diagram } from '../../core/src/model';
import type { Styles } from '../../core/src/style';
import type { Deed } from '../../core/src/trigger';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, thing, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const section = 'section[aria-label="While you try the screens"]';
const STYLES: Styles = {
  colors: [{ id: sure(StyleId, 'ink'), name: 'Ink', color: '#112233' }],
  texts: [],
  lengths: [{ id: sure(StyleId, 'count'), name: 'Count', length: 2 }],
  words: [{ id: sure(StyleId, 'hello'), name: 'Hello', words: 'Hi' }],
  switches: [{ id: sure(StyleId, 'agreed'), name: 'Agreed', on: false }],
  modes: [{ id: sure(ModeId, 'night'), name: 'Night' }],
};
const page = (container = true): Diagram =>
  drawing([
    made(thingId('first'), [100, 100], { parent: thingId('layer'), container }),
    made(thingId('last'), [100, 100], {
      parent: thingId('layer'),
      container,
      box: { x: 300, y: 0, width: 100, height: 100 },
    }),
    {
      ...newLine(thingId('layer'), endAt(thingId('first')), endAt(thingId('last')), 'straight'),
      id: thingId('way'),
    },
  ]);
const opened = async (styles?: Styles): Promise<Opened> => {
  const editor = await open({ defaultDiagram: { ...page(), styles } });
  await press(thing('first'), 50, 10);
  return editor;
};
const deedsIn = ({ now }: Opened): readonly Deed[] | undefined => {
  const shape = thingsOf(now()).find(({ id }) => id === 'first');
  return shape?.kind === 'shape' ? shape.deeds : undefined;
};
const push = async (label: string): Promise<void> => {
  one(`${section} button[aria-label="${label}"]`).click();
  await flush();
};
const rowsOf = (label: string, within = section): HTMLElement[] =>
  all(`${within} label`).filter((row) => row.querySelector('span')?.textContent === label);
const listOf = (label: string, within?: string): HTMLSelectElement => {
  const list = rowsOf(label, within)[0]?.querySelector('select');
  if (!(list instanceof HTMLSelectElement)) throw new Error(`no ${label}`);
  return list;
};
const choose = async (label: string, value: string, within?: string): Promise<void> => {
  const list = listOf(label, within);
  list.value = value;
  list.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const type = async (label: string, value: string): Promise<void> => {
  const field = rowsOf(label)[0]?.querySelector('input');
  if (!(field instanceof HTMLInputElement)) throw new Error(`no ${label}`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const optionsOf = (label: string): string[] =>
  [...listOf(label).querySelectorAll('option')].map(({ value }) => value);

test('a shape beside the screens does nothing', async () => {
  await open({ defaultDiagram: page(false) });
  await press(thing('first'), 50, 50);
  expect(all(section)).toHaveLength(0);
});
test('a shape on a screen goes back, with a press or with something else', async () => {
  const editor = await opened();
  await push('Add something that it does');
  expect(deedsIn(editor)).toEqual([{ does: 'back' }]);
  await choose('Begins', 'wait');
  expect(deedsIn(editor)).toEqual([{ does: 'back', trigger: { on: 'wait', time: 800 } }]);
  await push('Remove what it does 1');
  expect(deedsIn(editor)).toBeUndefined();
});
test('without styles, it can do nothing else, and nothing has to be so', async () => {
  await opened();
  await push('Add something that it does');
  expect(optionsOf('Does')).toEqual(['back']);
  expect(rowsOf('Only if')).toHaveLength(0);
  // It says where a condition comes from
  expect(one('section[aria-label="While you try the screens"]').textContent).toContain(
    'add a value under “Styles”',
  );
});
test('a style gets another value, in the field that suits it', async () => {
  const editor = await opened(STYLES);
  await push('Add something that it does');
  expect(optionsOf('Does')).toEqual(['back', 'set', 'work', 'add', 'turn', 'mode']);
  await choose('Does', 'set');
  expect(deedsIn(editor)).toMatchObject([{ does: 'set', style: sure(StyleId, 'hello'), to: 'Hi' }]);
  await type('Value', 'Welcome');
  expect(deedsIn(editor)).toMatchObject([{ style: sure(StyleId, 'hello'), to: 'Welcome' }]);
  await type('Value', '');
  expect(deedsIn(editor)).toMatchObject([{ style: sure(StyleId, 'hello'), to: '' }]);
  await choose('Style', 'agreed');
  await choose('Value', 'on');
  expect(deedsIn(editor)).toMatchObject([{ style: sure(StyleId, 'agreed'), to: true }]);
  await choose('Style', 'count');
  await type('Value', '7');
  expect(deedsIn(editor)).toMatchObject([{ style: sure(StyleId, 'count'), to: 7 }]);
  await choose('Style', 'ink');
  expect(deedsIn(editor)).toMatchObject([{ style: sure(StyleId, 'ink'), to: '#112233' }]);
});
test('a length gets more, a switch turns, and the mode changes', async () => {
  const editor = await opened(STYLES);
  await push('Add something that it does');
  await choose('Begins', 'down');
  await choose('Does', 'add');
  await type('By', '-3');
  // What begins it stays with every kind
  expect(deedsIn(editor)).toMatchObject([
    { does: 'add', style: sure(StyleId, 'count'), by: -3, trigger: { on: 'down' } },
  ]);
  await choose('Does', 'turn');
  expect(deedsIn(editor)).toMatchObject([
    { does: 'turn', style: sure(StyleId, 'agreed'), trigger: { on: 'down' } },
  ]);
  await choose('Does', 'mode');
  expect(deedsIn(editor)).toMatchObject([{ does: 'mode', mode: 'night' }]);
  const last = `${section} [aria-label="Does 1"]`;
  await choose('Mode', '', last);
  expect(deedsIn(editor)?.[0]).toMatchObject({ does: 'mode', mode: undefined });
});
test('a value is worked out, and a condition is written, with the names of the styles', async () => {
  const editor = await opened(STYLES);
  await push('Add something that it does');
  await choose('Does', 'work');
  await choose('Style', 'count');
  const told = (): string => one(`${section} [aria-label="Does 1"]`).textContent;
  expect(deedsIn(editor)).toMatchObject([
    { does: 'work', style: sure(StyleId, 'count'), term: '{count} + 1' },
  ]);
  expect(told()).toContain('Now: 3');
  await type('Expression', '(Count + 5) * 2');
  expect(deedsIn(editor)).toMatchObject([{ term: '({count} + 5) * 2' }]);
  expect(told()).toContain('Now: 14');
  // Half a sum, and one of another kind, say what can be typed, and the last good one stays
  await type('Expression', '(Count + 5) *');
  expect(told()).toContain('Use + - * / ( )');
  await type('Expression', 'Hello + "!"');
  expect(told()).toContain('Use + - * / ( )');
  expect(deedsIn(editor)).toMatchObject([{ term: '({count} + 5) * 2' }]);
  await choose('Does', 'back');
  await choose('Only if', 'count');
  await choose('Only if', '= ');
  expect(deedsIn(editor)).toMatchObject([{ when: { term: '{count} == 2' } }]);
  await type('Expression', 'Count > 3 and not Agreed');
  expect(deedsIn(editor)).toMatchObject([{ when: { term: '{count} > 3 and not {agreed}' } }]);
  expect(told()).toContain('Now: no');
  await choose('Only if', '');
  expect(deedsIn(editor)?.[0]?.when).toBeUndefined();
});
test('it does several things, each under its own condition', async () => {
  const editor = await opened(STYLES);
  await push('Add something that it does');
  await push('Add something that it does');
  const second = `${section} [aria-label="Does 2"]`;
  await choose('Only if', 'count', second);
  await choose('How', 'more', second);
  expect(deedsIn(editor)).toEqual([
    { does: 'back' },
    { does: 'back', when: { style: sure(StyleId, 'count'), how: 'more', than: 2 } },
  ]);
  await type('This value', '5');
  expect(deedsIn(editor)?.[1]?.when).toMatchObject({ than: 5 });
  // Words have no more and less
  await choose('Only if', 'hello', second);
  expect(optionsOf('How')).toEqual(['is', 'isNot']);
  await choose('Only if', '', second);
  expect(deedsIn(editor)?.[1]?.when).toBeUndefined();
  await push('Remove what it does 1');
  expect(deedsIn(editor)).toHaveLength(1);
});
test('a style that is gone is shown as none, and another one can be chosen', async () => {
  const editor = await open({
    defaultDiagram: {
      ...drawing([
        made(thingId('first'), [100, 100], {
          parent: thingId('layer'),
          container: true,
          deeds: [
            {
              does: 'turn',
              style: sure(StyleId, 'gone'),
              when: { style: sure(StyleId, 'gone'), how: 'is', than: 1 },
            },
          ],
        }),
      ]),
      styles: STYLES,
    },
  });
  await press(thing('first'), 50, 10);
  expect([listOf('Style').value, listOf('Only if').value]).toEqual(['', '']);
  await choose('Style', 'agreed');
  expect(deedsIn(editor)).toMatchObject([{ does: 'turn', style: sure(StyleId, 'agreed') }]);
});
test('a line goes on only if a style is so', async () => {
  const editor = await opened(STYLES);
  await press(thing('way'), 200, 50);
  await choose('Only if', 'agreed');
  const line = () => thingsOf(editor.now()).find(({ id }) => id === 'way');
  expect(line()).toMatchObject({
    when: { style: sure(StyleId, 'agreed'), how: 'is', than: false },
  });
  await choose('This value', 'on');
  expect(line()).toMatchObject({ when: { than: true } });
});
