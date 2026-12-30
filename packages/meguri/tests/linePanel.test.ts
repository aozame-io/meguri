/** The part of the panel for the way of a line, what it is made of, its signs, and the gaps at its ends. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import { ARROW_KEYS } from '../../core/src/looks';
import type { Diagram, Line } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { wordsOf } from '../src/words';
import { clear, click, open, press, thing, thingsOf, type Opened } from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const lineOf = (diagram: Diagram): Line => {
  const line = thingsOf(diagram).find(({ id }) => id === 'l');
  if (line?.kind !== 'line') throw new Error('no line');
  return line;
};
const PART = 'section[aria-label="Line"]';
const rowOf = (label: string): Element | undefined =>
  all(`${PART} label`).find((row) => row.textContent.startsWith(label));
const fieldOf = (label: string): HTMLInputElement | HTMLSelectElement => {
  const field = rowOf(label)?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
  if (field === undefined || field === null) throw new Error(`no field ${label}`);
  return field;
};
const change = async (label: string, value: string): Promise<void> => {
  const field = fieldOf(label);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const chosen = async (): Promise<Opened> => {
  const opened = await open({ defaultDiagram: pair });
  await press(thing('l'), 230, 70);
  return opened;
};
/** What is said about the line in a `.drawio` file, and read from there again. */
const again = async (diagram: Diagram): Promise<Line> =>
  lineOf(await readDrawio(writeDrawio(diagram)));

test('each way that is offered is taken, kept in the file, and shown as the one chosen', async () => {
  const { now } = await chosen();
  const ways = Array.from(fieldOf('Route').querySelectorAll('option'), ({ value }) => value);
  expect(ways).toHaveLength(9);
  const seen = await ways.reduce<Promise<string[]>>(async (before, way) => {
    const done = await before;
    await change('Route', way);
    expect(fieldOf('Route').value).toBe(way);
    const { route, leans, curved } = lineOf(now());
    const read = await again(now());
    expect([read.route, read.leans, read.curved]).toEqual([route, leans, curved]);
    return [...done, [route, leans, curved].join(',')];
  }, Promise.resolve([]));
  expect(new Set(seen).size).toBe(ways.length);
});

test('each thing that a line can be made of is drawn in its own way', async () => {
  const { now } = await chosen();
  const kinds = Array.from(fieldOf('Line kind').querySelectorAll('option'), ({ value }) => value);
  const drawn = await kinds.reduce<Promise<string[]>>(async (before, kind) => {
    const done = await before;
    await change('Line kind', kind);
    expect(lineOf(now()).body?.as ?? 'single').toBe(kind);
    expect(await again(now())).toHaveProperty('body', lineOf(now()).body);
    return [...done, one('[data-thing="l"]').innerHTML];
  }, Promise.resolve([]));
  expect(kinds).toHaveLength(7);
  // Without a color inside, a wire and a line with an edge look like any other
  expect(new Set(drawn).size).toBe(5);
});

describe('fields that only some lines have', () => {
  test('a breadth for what has one', async () => {
    const { now } = await chosen();
    expect(rowOf('Breadth')).toBeUndefined();
    await change('Line kind', 'pipe');
    await change('Breadth', '24');
    expect(lineOf(now()).body).toEqual({ as: 'pipe', width: 24 });
    expect(rowOf('Extra breadth of the head')).toBeUndefined();
    await change('Line kind', 'arrow');
    await change('Extra breadth of the head', '30');
    expect(lineOf(now()).body).toMatchObject({ as: 'arrow', start: 30, end: 30 });
    await change('Line kind', 'wire');
    expect(rowOf('Breadth')).toBeUndefined();
  });
  test('a color inside for what has an inside', async () => {
    await chosen();
    const isOffered = (): boolean => one(PART).textContent.includes('Color inside the line');
    expect(isOffered()).toBe(false);
    await change('Line kind', 'lined');
    expect(isOffered()).toBe(true);
    await change('Line kind', 'double');
    expect(isOffered()).toBe(false);
  });
  test('squarely between the shapes only for a straight one', async () => {
    const { now } = await chosen();
    const box = (): HTMLElement | undefined =>
      all(`${PART} label`)
        .find((label) => label.textContent.includes('Squarely'))
        ?.querySelector('input') ?? undefined;
    expect(box()).toBeUndefined();
    await change('Route', 'straight');
    box()?.click();
    await flush();
    expect(lineOf(now()).upright).toBe(true);
    expect(await again(now())).toMatchObject({ upright: true });
    box()?.click();
    await flush();
    expect(lineOf(now()).upright).toBeUndefined();
  });
});

test('a sign that is not offered stays, and is in the list for this line', async () => {
  const odd = await readDrawio(
    fileOf(cells(PAIR.replace('style="edgeStyle', 'style="endArrow=someOther;edgeStyle'))),
  );
  await open({ defaultDiagram: odd });
  await press(thing('l'), 230, 70);
  expect(fieldOf('End').querySelectorAll('option')).toHaveLength(ARROW_KEYS.length + 1);
  expect(fieldOf('Start').querySelectorAll('option')).toHaveLength(ARROW_KEYS.length);
});

test('signs, their sizes, and gaps at the ends are taken back one by one', async () => {
  const { now } = await chosen();
  const first = lineOf(now());
  await change('Start', 'diamondHollow');
  expect(lineOf(now()).start).toMatchObject({ head: 'diamond', filled: false });
  await change('Start size', '18');
  await change('Gap at end', '12');
  await change('Gap at start', '7');
  expect(lineOf(now()).start.size).toBe(18);
  expect(lineOf(now()).apart).toEqual({ from: 7, to: 12 });
  expect(await again(now())).toMatchObject({ apart: { from: 7, to: 12 } });
  await click('Undo');
  expect(lineOf(now()).apart).toEqual({ from: 0, to: 12 });
  await click('Undo');
  await click('Undo');
  await click('Undo');
  expect(lineOf(now())).toEqual(first);
});

test('every way, kind and sign has a name of its own in each language', () => {
  ['en', 'ja', 'zh'].forEach((locale) => {
    const { routes, lineBodies, arrowNames } = wordsOf(locale, undefined);
    [routes, lineBodies, arrowNames].forEach((names) => {
      const said = Object.values(names);
      expect(new Set(said).size).toBe(said.length);
      expect(said).not.toContain('');
    });
    expect(ARROW_KEYS.filter((key) => arrowNames[key] === undefined)).toEqual([]);
  });
});
