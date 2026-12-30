/** What a drawing says to whoever builds it: what is ready, notes, distances, and colors in another way. */
import { describe, expect, test } from 'bun:test';

import { withColorsIn } from '../src/editor/colorWays';
import { copiedInto } from '../src/editor/copies';
import { removed, renewed } from '../src/editor/edits';
import { pageCommands } from '../src/editor/pages';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { soundNote } from '../src/handover';
import type { Diagram } from '../src/model';
import { all, at, opened, pageOf, parts, wordsIn } from './handingSamples';
import { thingId, thingIds } from './ids';
import { drawing } from './stackSamples';

describe('what is ready', () => {
  test('the mark is put on all that is chosen, taken away, and undone in one step', () => {
    const { editor, hand, shape } = opened([at('a', 0), at('b', 200)], thingId('a'), thingId('b'));
    hand.markReady(true);
    expect(hand.readyShapes().map(({ id }) => id)).toEqual(thingIds('a', 'b'));
    editor.select(thingIds('a'));
    hand.markReady(false);
    expect(shape('a').ready).toBeUndefined();
    expect(hand.readyShapes().map(({ id }) => id)).toEqual(thingIds('b'));
    editor.undo();
    editor.undo();
    expect(hand.readyShapes()).toEqual([]);
  });
  test('its sign is on the drawing without the panel too, but not when it is far away', () => {
    const { editor, hand } = opened([at('a', 0, 0, { ready: true }), at('b', 200)]);
    expect(parts(hand.notedMarks(all), 'ready').map(({ attrs }) => attrs['data-on'])).toEqual([
      'a',
    ]);
    expect(hand.notedMarks(() => false)).toEqual([]);
    editor.set({ view: { x: 0, y: 0, scale: 0.1 } });
    expect(hand.notedMarks(all)).toEqual([]);
  });
});

describe('a note', () => {
  test('is a sign on the drawing, and is read after a press on it, with all its rows', () => {
    const { editor, hand } = opened([
      at('a', 0, 0, { note: { text: 'row\n'.repeat(20), tells: ['size'] } }),
      at('b', 200, 0, { note: { text: '', tells: ['size'] } }),
    ]);
    const signs = () =>
      parts(hand.notedMarks(all), 'note-sign').map(({ attrs }) => attrs['data-note']);
    expect(signs()).toEqual(['a']);
    expect(parts(hand.notedMarks(all), 'note')).toEqual([]);
    hand.readNote('a');
    expect(wordsIn(hand.notedMarks(all))).toEqual(Array.from({ length: 20 }, () => 'row'));
    hand.readNote('a');
    expect(parts(hand.notedMarks(all), 'note')).toEqual([]);
    hand.readNote('a');
    hand.readNote(undefined);
    expect(editor.state().reading).toBeUndefined();
    hand.showNotes(true);
    expect(signs()).toEqual([]);
  });
  test('it takes texts and what it shows, and is gone when it says nothing', () => {
    const { hand, shape } = opened([at('a', 0)], thingId('a'));
    hand.writeNote({ text: 'Opens the menu' });
    hand.writeNote({ tells: ['fill', 'size'] });
    expect(shape('a').note).toEqual({ text: 'Opens the menu', tells: ['size', 'fill'] });
    hand.writeNote({ text: '' });
    expect(shape('a').note).toEqual({ text: '', tells: ['size', 'fill'] });
    hand.writeNote({ tells: [] });
    expect(shape('a').note).toBeUndefined();
  });
  test('what is typed one after the other is one step to go back to', () => {
    const { editor, hand, shape } = opened([at('a', 0)], thingId('a'));
    ['O', 'Op', 'Open'].forEach((text) => hand.writeNote({ text }));
    editor.undo();
    expect(shape('a').note).toBeUndefined();
  });
  test('with two chosen, nothing is written', () => {
    const { editor, hand } = opened([at('a', 0), at('b', 200)], thingId('a'), thingId('b'));
    const before = editor.page();
    hand.writeNote({ text: 'x' });
    expect(editor.page()).toBe(before);
  });
  test('on the drawing it has the text and the rules of the CSS that it shows, in the colors chosen', () => {
    const { editor, hand } = opened([
      at('a', 0, 0, { note: { text: 'One\nTwo', tells: ['size', 'fill'] } }),
    ]);
    expect(parts(hand.notedMarks(all), 'note')).toEqual([]);
    hand.showNotes(true);
    expect(wordsIn(hand.notedMarks(all))).toEqual([
      'One',
      'Two',
      'width: 100px',
      'height: 40px',
      'background: #ffffff',
    ]);
    hand.writeColors('rgb');
    expect(wordsIn(hand.notedMarks(all))).toContain('background: rgb(255 255 255)');
    editor.set({ view: { x: 0, y: 0, scale: 0.2 } });
    expect(parts(hand.notedMarks(all), 'note')).toEqual([]);
  });
  test('a long text goes on in more rows, and a very long one ends', () => {
    const { hand } = opened([
      at('a', 0, 0, { note: { text: 'some words '.repeat(12), tells: [] } }),
      at('b', 0, 300, { note: { text: 'row\n'.repeat(40), tells: ['size'] } }),
    ]);
    hand.showNotes(true);
    const [first, second] = parts(hand.notedMarks(all), 'note').map((mark) => wordsIn([mark]));
    expect(first?.length).toBeGreaterThan(2);
    expect(first?.join(' ').replaceAll(/\s+/gu, ' ')).toBe('some words '.repeat(12).trim());
    expect(second).toHaveLength(12);
    expect(second?.at(-1)).toBe('…');
  });
  test('nothing sound is left of an empty one', () => {
    expect(soundNote({ text: ' \n', tells: [] })).toBeUndefined();
    expect(soundNote({ text: '', tells: ['text', 'size', 'text'] })?.tells).toEqual([
      'size',
      'text',
    ]);
  });
});

describe('a distance that stays', () => {
  test('it is there for two shapes in either order, and once', () => {
    const { editor, hand } = opened(
      [at('a', 0), at('b', 130), at('c', 300)],
      thingId('a'),
      thingId('b'),
    );
    expect(hand.isMeasured()).toBeFalse();
    hand.keepMeasure(true);
    editor.select(thingIds('b', 'a'));
    expect(hand.isMeasured()).toBeTrue();
    hand.keepMeasure(true);
    expect(editor.page().measures).toHaveLength(1);
    hand.keepMeasure(false);
    expect(editor.page().measures).toBeUndefined();
    editor.select(thingIds('a'));
    expect(hand.isMeasured()).toBeUndefined();
    hand.keepMeasure(true);
    expect(editor.page().measures).toBeUndefined();
  });
  test('it goes by where the shapes are now, and is not shown when one is gone', () => {
    const { editor, hand, change } = opened(
      [at('a', 0), at('b', 130), at('c', 400)],
      thingId('a'),
      thingId('b'),
    );
    hand.keepMeasure(true);
    hand.showNotes(true);
    expect(wordsIn(hand.notedMarks(all))).toEqual(['30']);
    change('b', { box: { x: 150, y: 0, width: 100, height: 40 } });
    expect(wordsIn(hand.notedMarks(all))).toEqual(['50']);
    editor.edit((page) => removed(page, thingIds('b')));
    expect(wordsIn(hand.notedMarks(all))).toEqual([]);
    editor.select(thingIds('a', 'c'));
    hand.keepMeasure(true);
    expect(editor.page().measures).toEqual([{ from: thingId('a'), to: thingId('c') }]);
  });
  test('a second page, and one with other ids, measure their own shapes', () => {
    const { editor, hand } = opened([at('a', 0), at('b', 130)], thingId('a'), thingId('b'));
    hand.keepMeasure(true);
    const { page, idOf } = renewed(editor.page(), ['a']);
    expect(page.measures).toEqual([{ from: idOf(thingId('a')), to: thingId('b') }]);
    pageCommands(editor).duplicatePage('Two');
    const next = editor.page();
    const own = next.things.flatMap(({ id, kind }) => (kind === 'shape' ? [id] : []));
    const [measure] = next.measures ?? [];
    expect([measure?.from, measure?.to]).toEqual(own);
    expect(own).not.toContain('a');
  });
});

describe('files', () => {
  const things = [
    at('a', 0, 0, { ready: true, note: { text: 'a; b=1, 100%\n“注記”', tells: ['size', 'text'] } }),
    at('b', 130, 0, { note: { text: '', tells: ['layout'] } }),
    at('c', 300),
  ];
  const diagram: Diagram = {
    ...drawing(things),
    pages: [
      {
        ...pageOf(drawing(things)),
        measures: [{ from: thingId('a'), to: thingId('b') }],
      },
    ],
  };
  test.each([
    ['our own', (one: Diagram) => Promise.resolve(readOwn(JSON.parse(writeOwn(one))))],
    ['.drawio', (one: Diagram) => readDrawio(writeDrawio(one))],
  ])('%s keeps all of it', async (_, again) => {
    const page = pageOf(await again(diagram));
    expect(page.measures).toEqual([{ from: thingId('a'), to: thingId('b') }]);
    const found = page.things.filter((thing) => thing.kind === 'shape');
    expect(found.map(({ ready }) => ready)).toEqual([true, undefined, undefined]);
    expect(found.map(({ note }) => note)).toEqual(things.map(({ note }) => note));
  });
  test('the note of a shape and that of its component do not get in the way of each other', async () => {
    const main = at('main', 0, 0, {
      component: { name: 'Button', note: 'For all' },
      note: { text: 'For this one', tells: [] },
    });
    const page = pageOf(await readDrawio(writeDrawio(drawing([main]))));
    expect(page.things.find(({ id }) => id === 'main')).toMatchObject({
      component: { note: 'For all' },
      note: { text: 'For this one' },
    });
  });
  test('what makes no sense is left out of a .drawio file', async () => {
    const text = writeDrawio(diagram)
      .replace(/meguriHintShows=size,text/u, 'meguriHintShows=size,nonsense')
      .replace(/meguriHint=[^;]*/u, 'meguriHint=%zz');
    const first = pageOf(await readDrawio(text)).things.find(({ kind }) => kind === 'shape');
    expect(first?.kind === 'shape' && first.note).toEqual({ text: '', tells: ['size'] });
  });
  test('a file of our own with a wrong note is refused', () => {
    const text = writeOwn(diagram).replace('"tells":["size","text"]', '"tells":["nonsense"]');
    expect(() => readOwn(JSON.parse(text))).toThrow('tells');
  });
});

test('a second one of a shape keeps the note, and a copy of a component does not', () => {
  const note = { text: 'Mind the gap', tells: [] };
  const main = at('main', 0, 0, { ready: true, note, component: { name: 'Button' } });
  const page = pageOf(drawing([main, at('plain', 200, 0, { ready: true, note })]));
  const { page: next, ids } = copiedInto(
    page,
    page.things.slice(1),
    { x: 0, y: 90 },
    thingId('layer'),
    () => true,
  );
  const [copy, second] = ids.map((id) => next.things.find((thing) => thing.id === id));
  expect(copy).toMatchObject({ copyOf: 'main', ready: undefined, note: undefined });
  expect(second).toMatchObject({ ready: true, note });
});

describe('colors in the CSS', () => {
  test.each([
    ['#ff0000', 'rgb(255 0 0)', 'hsl(0 100% 50%)', 'oklch(62.8% 0.258 29)'],
    ['#00ff00', 'rgb(0 255 0)', 'hsl(120 100% 50%)', 'oklch(86.6% 0.295 142)'],
    ['#0000ff', 'rgb(0 0 255)', 'hsl(240 100% 50%)', 'oklch(45.2% 0.313 264)'],
    ['#ffffff', 'rgb(255 255 255)', 'hsl(0 0% 100%)', 'oklch(100% 0 0)'],
    ['#000', 'rgb(0 0 0)', 'hsl(0 0% 0%)', 'oklch(0% 0 0)'],
    ['#ff008080', 'rgb(255 0 128 / 50%)', 'hsl(330 100% 50% / 50%)', 'oklch(64.5% 0.26 2 / 50%)'],
  ])('%s', (hex, rgb, hsl, oklch) => {
    expect(withColorsIn(`color: ${hex};`, 'hex')).toBe(`color: ${hex};`);
    expect(withColorsIn(`color: ${hex};`, 'rgb')).toBe(`color: ${rgb};`);
    expect(withColorsIn(`color: ${hex};`, 'hsl')).toBe(`color: ${hsl};`);
    expect(withColorsIn(`color: ${hex};`, 'oklch')).toBe(`color: ${oklch};`);
  });
  test('names of styles and fonts are left alone, and a shadow is changed too', () => {
    const css = [
      'background: #ff0000; /* Red #ff0000 */',
      'font-family: "Font #123";',
      'box-shadow: 0 2px 4px rgb(0 0 255 / 25%);',
      'border: 1px solid light-dark(#000000, #ffffff);',
    ].join('\n');
    expect(withColorsIn(css, 'hsl').split('\n')).toEqual([
      'background: hsl(0 100% 50%); /* Red #ff0000 */',
      'font-family: "Font #123";',
      'box-shadow: 0 2px 4px hsl(240 100% 50% / 25%);',
      'border: 1px solid light-dark(hsl(0 0% 0%), hsl(0 0% 100%));',
    ]);
  });
});
