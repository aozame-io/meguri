/** What the panel asks about the chosen things, on a page with very many of them. */
import { expect, test } from 'bun:test';

import { Color, sure, type ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import { beginningAt } from '../src/editor/across';
import { createEditor } from '../src/editor/editor';
import { drawnAmong, hasPlan } from '../src/editor/meantTables';
import { readableCommands } from '../src/editor/readable';
import type { Shape } from '../src/model';
import { thingId } from './ids';
import { pageOf, shape } from './playSamples';

const boxAt = (id: string, x: number, y: number, width = 120, height = 60): Shape =>
  shape(thingId(id), 0, { box: { x, y, width, height } });
const idsOf = (shapes: readonly Shape[]): ThingId[] => shapes.map(({ id }) => id);

test('shapes that begin between two places are found in the order that they are drawn in', () => {
  const shapes = [boxAt('c', 30, 0), boxAt('a', 10, 0), boxAt('far', 90, 0), boxAt('b', 20, 0)];
  const hidden = { ...boxAt('no', 25, 0), hidden: true };
  expect(idsOf(beginningAt([...shapes, hidden], 10, 31))).toEqual(
    ['c', 'a', 'b'].map((id) => thingId(id)),
  );
  expect(beginningAt(shapes, 91, 200)).toEqual([]);
  expect(beginningAt([], 0, 100)).toEqual([]);
});

test('that a box can be a table is known without a look at the others, and is what the whole look says', () => {
  const [card, row, note] = [
    boxAt('card', 0, 0, 200, 120),
    { ...boxAt('row', 10, 40, 180, 24), shape: 'text' },
    { ...boxAt('note', 400, 0), shape: 'note' },
  ];
  const page = pageOf(card, row, note);
  [[card], [row], [card, row], [card, note]].forEach((chosen) => {
    const ids = idsOf(chosen);
    expect([ids, hasPlan(page, ids)]).toEqual([ids, drawnAmong(page, ids).shapes.size > 0]);
  });
  expect(drawnAmong(page, idsOf([card, row])).shapes.size).toBe(1);
  expect(hasPlan(page, idsOf([note]))).toBe(false);
});

test('ten thousand boxes beside each other are looked at in a moment', () => {
  // With a look from each box at all others, this took 15 seconds
  const all = Array.from({ length: 10_000 }, (_, i) =>
    boxAt(String(i), (i % 100) * 180, Math.floor(i / 100) * 110),
  );
  const page = pageOf(...all);
  const start = performance.now();
  expect(drawnAmong(page, idsOf(all)).shapes.size).toBe(10_000);
  expect(performance.now() - start).toBeLessThan(5000);
});

test('how well texts can be read is said for a few on a large page, and not for all of them', () => {
  const all = Array.from({ length: 1500 }, (_, i) => boxAt(String(i), i * 180, 0));
  const editor = createEditor(
    { pages: [pageOf(...all)], kept: undefined },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = readableCommands(editor);
  editor.select(idsOf(all.slice(0, 3)));
  expect(commands.legible()?.level).toBe('AAA');
  editor.select(idsOf(all));
  expect(commands.legible()).toBeUndefined();
});

test('the texts that are hard to read are looked for once, and not each time that the panel asks', () => {
  const editor = createEditor(
    { pages: [pageOf(boxAt('a', 0, 0), boxAt('b', 200, 0))], kept: undefined },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = readableCommands(editor);
  const found = commands.faintTexts();
  editor.set({ view: { ...editor.state().view, scale: 2 } });
  expect(commands.faintTexts()).toBe(found);
  editor.edit((page) => ({ ...page, background: sure(Color, '#101010') }));
  expect(commands.faintTexts()).not.toBe(found);
});
