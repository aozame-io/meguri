/** What an app gives the editor to choose from: colors, fonts, and items of the menu. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram, Thing } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import type { AppMenuItem, MenuPlace } from '../src/appMenu';
import { fontsIn } from '../src/fonts';
import { letterSwatchesOf, swatchesOf } from '../src/swatches';
import { wordsOf } from '../src/words';
import { canvas, clear, key, open, press, thing, textsOf } from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const COLORS = Array.from({ length: 10 }, (_, i) => ({
  value: `#00000${String(i)}`,
  name: `Ink ${String(i)}`,
}));
const words = wordsOf('en', undefined);

describe('colors and fonts', () => {
  test('are ours, in the words of the page, as long as the app has none', () => {
    expect(swatchesOf(words)).toHaveLength(16);
    expect(swatchesOf(wordsOf('ja', undefined))[0]?.title).toBe('白');
    expect(letterSwatchesOf(words)[0]).toEqual({ value: '#000000', title: 'Black' });
    expect(fontsIn(words).map(([family]) => family)).toContain('Georgia');
  });
  test('are those of the app instead, and beside the text the first eight', () => {
    const own = { ...words, offers: { colors: COLORS, fonts: ['Inter'] } };
    expect(swatchesOf(own)).toHaveLength(10);
    expect(swatchesOf(own)[9]).toEqual({ value: '#000009', title: 'Ink 9' });
    expect(letterSwatchesOf(own).map(({ title }) => title)).toEqual(
      COLORS.slice(0, 8).map(({ name }) => name),
    );
    // What every computer has in some form stays
    expect(fontsIn(own).map(([family]) => family)).toEqual(['Inter', 'serif', 'monospace']);
  });
  test('one of the two leaves the other as it is', () => {
    const own = { ...words, offers: { colors: COLORS } };
    expect(fontsIn(own)).toEqual(fontsIn(words));
  });
  test('an empty list offers none', () => {
    expect(swatchesOf({ ...words, offers: { colors: [] } })).toEqual([]);
  });
  test('stand in the panel, where the font of the drawing stays there too', async () => {
    const styled = await readDrawio(
      fileOf(cells(PAIR.replace('style="', 'style="fontFamily=Papyrus;'))),
    );
    await open({ diagram: styled, colors: COLORS, fonts: ['Inter'] });
    await press(thing('a'), 60, 50);
    const fonts = Array.from(
      one('section[aria-label="Text"]').querySelectorAll('option'),
      ({ value }) => value,
    );
    expect(fonts).toContain('Inter');
    expect(fonts).not.toContain('Georgia');
    expect(fonts).toContain('Papyrus');
    // While a text is written, they are beside it
    canvas().focus();
    await key('Enter');
    const bar = '[role="toolbar"][aria-label="Chosen letters"]';
    expect(all(`${bar} [aria-label^="Ink"]`)).toHaveLength(8);
    expect(all(`${bar} [aria-label="Black"]`)).toEqual([]);
  });
});

describe('items of the menu', () => {
  const items = (): string[] =>
    all('[aria-label="What to do here"] [role="menuitem"]').map((el) => el.textContent);
  const pressItem = async (title: string): Promise<void> => {
    all('[role="menuitem"]')
      .find((el) => el.textContent === title)
      ?.click();
    await flush();
  };
  const renamed = (diagram: Diagram, id: string): Diagram => ({
    ...diagram,
    pages: diagram.pages.map((page) => ({
      ...page,
      things: page.things.map((was): Thing =>
        was.id === id && was.kind === 'shape' ? { ...was, name: 'Asked' } : was,
      ),
    })),
  });

  test('come below ours, and know what is chosen', async () => {
    const places: MenuPlace[] = [];
    await open({
      diagram: pair,
      menuItems(place): AppMenuItem[] {
        places.push(place);
        return place.chosen.length === 0 ? [] : [{ title: `Ask about ${place.chosen.join(',')}` }];
      },
    });
    const before = items();
    expect(places.at(-1)).toMatchObject({ page: pair.pages[0]?.id, chosen: [] });
    await press(thing('a'), 60, 50);
    expect(items().at(-1)).toBe('Ask about a');
    canvas().focus();
    await key('Escape');
    expect(items()).toEqual(before);
  });
  test('do what the app wants, once, and leave the drawing alone', async () => {
    let times = 0;
    const editor = await open({
      diagram: pair,
      menuItems: () => [
        {
          title: 'Send it',
          onClick() {
            times += 1;
          },
        },
      ],
    });
    await pressItem('Send it');
    expect(times).toBe(1);
    expect(editor.edits()).toBe(0);
  });
  test('change the drawing in one step, which undo takes back', async () => {
    const editor = await open({
      diagram: pair,
      menuItems: ({ chosen: [id = ''] }) => [
        { title: 'Give it a name', edit: (diagram) => renamed(diagram, id) },
      ],
    });
    await press(thing('a'), 60, 50);
    await pressItem('Give it a name');
    expect(editor.edits()).toBe(1);
    expect(editor.now().pages[0]?.things.find(({ id }) => id === 'a')?.name).toBe('Asked');
    canvas().focus();
    await key('z', { ctrlKey: true });
    expect(editor.now().pages[0]?.things.find(({ id }) => id === 'a')?.name).toBeUndefined();
    expect(textsOf(editor.now())).toEqual(textsOf(pair));
  });
  test('that give the same drawing back are no step', async () => {
    const editor = await open({
      diagram: pair,
      menuItems: () => [{ title: 'Look', edit: (diagram) => diagram }],
    });
    await pressItem('Look');
    expect(editor.edits()).toBe(0);
  });
  test('that change it are not there when it is only looked at', async () => {
    await open({
      diagram: pair,
      readOnly: true,
      menuItems: () => [{ title: 'Change', edit: (diagram) => diagram }, { title: 'Send it' }],
    });
    expect(items()).toContain('Send it');
    expect(items()).not.toContain('Change');
  });
  test('are found with Ctrl+K as well', async () => {
    await open({ diagram: pair, menuItems: () => [{ title: 'Send it' }] });
    canvas().focus();
    await key('k', { ctrlKey: true });
    expect(all('dialog [role="option"]').map((el) => el.textContent)).toContain('Send it');
  });
});
