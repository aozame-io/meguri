/** The part of the format panel for gradients and patterns, and the handles on the drawing. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Paint } from '../../core/src/paint';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, click, drag, key, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const PART = 'section[aria-label="Paints over the fill"]';
const PULL = 'Pull it on the drawing';
type Part = { paints: () => readonly Paint[]; undo: () => Promise<unknown> };
const opened = async (paints = ''): Promise<Part> => {
  const style = `html=1;fillColor=#00ff00;${paints === '' ? '' : `meguriPaints=${paints};`}`;
  const second = vertex('b', 'Two', 'html=1;', 'x="300" y="0" width="80" height="40"');
  const { now } = await open({
    defaultDiagram: await readDrawio(fileOf(cells(vertex('a', 'One', style, BOX) + second))),
  });
  await press(thing('a'), 60, 30);
  return {
    paints: () => shape(now(), 'a').look.paints ?? [],
    undo: async () => {
      canvas().focus();
      return key('z', { ctrlKey: true });
    },
  };
};
/** The line has a button of the same name. */
async function add(): Promise<void> {
  one(`${PART} button[aria-label="Add a paint"]`).click();
  await flush();
}
const labels = (): string[] => all(`${PART} label`).map((row) => row.textContent.trim());
async function give(label: string, value: string, at = 0): Promise<void> {
  const rows = all(`${PART} label`).filter((row) => row.textContent.trim().startsWith(label));
  const to = rows[at]?.querySelector('input, select');
  if (!(to instanceof HTMLInputElement || to instanceof HTMLSelectElement))
    throw new TypeError(`no field ${label}`);
  to.value = value;
  const kind = to instanceof HTMLSelectElement ? 'change' : 'input';
  to.dispatchEvent(new Event(kind, { bubbles: true }));
  await flush();
}
const handles = (): (string | undefined)[] =>
  all('[data-blend]').map(({ dataset }) => dataset['blend']);
/** Pulls a handle from one place on the shape, which is 120 by 60 at 0, 0, to another one. */
const pull = (name: string, path: Parameters<typeof drag>[1], shiftKey = false): Promise<void> =>
  drag(one(`[data-blend="${name}"] rect`), path, { shiftKey });
const isPulled = (): string | null =>
  all(`${PART} button`)
    .find(({ textContent }) => textContent === PULL)
    ?.getAttribute('aria-pressed') ?? null;

test('adds paints on top, up to eight, and takes one away', async () => {
  const { paints } = await opened();
  await add();
  expect(paints()).toEqual([
    {
      as: 'linear',
      stops: [
        { at: 0, color: '#00ff00' },
        { at: 1, color: '#ffffff' },
      ],
    },
  ]);
  await add();
  await give('Kind', 'dots');
  expect(paints().map(({ as }) => as)).toEqual(['linear', 'dots']);
  await click('Remove paint 1');
  expect(paints().map(({ as }) => as)).toEqual(['dots']);
  await click('Remove paint 1');
  expect(paints()).toEqual([]);
});
test('hides one, and shows it again where it was; the kind can change meanwhile', async () => {
  const { paints } = await opened('dots 0:#ff0000|lines 0:#0000ff');
  await click('Hide paint 1');
  await give('Kind', 'grid', 1);
  expect(paints()).toMatchObject([{ as: 'grid', off: true }, { as: 'lines' }]);
  await click('Hide paint 1');
  expect(paints()[0]).not.toHaveProperty('off');
});
test('moves one over the next, and the uppermost goes no further', async () => {
  const { paints } = await opened('dots 0:#ff0000|lines 0:#0000ff|grid 0:#0000ff');
  await click('Move paint 1 up');
  expect(paints().map(({ as }) => as)).toEqual(['lines', 'dots', 'grid']);
  expect(all(`${PART} [aria-label$=" up"]`)).toHaveLength(2);
});
test('a color comes into the widest gap, has its own place, and two are left', async () => {
  const { paints } = await opened('linear 0:#ff0000 0.2:#00ff00 1:#0000ff');
  await click('Add a color');
  expect(paints()[0]?.stops.map(({ at }) => at)).toEqual([0, 0.2, 0.6, 1]);
  await give('Place', '30', 1);
  await give('Seen', '40', 1);
  expect(paints()[0]?.stops[1]).toEqual({ at: 0.3, color: '#00ff00', opacity: 0.4 });
  await click('Remove color 3');
  await click('Remove color 1');
  expect(paints()[0]?.stops.map(({ at }) => at)).toEqual([0.3, 1]);
  expect(all(`${PART} button[aria-label^="Remove color"]`)).toHaveLength(0);
});
test('each kind has only the fields that it has a use for', async () => {
  await opened('linear 0:#ff0000 1:#0000ff');
  const fields = ['Angle', 'Gap', 'Thickness', 'Middle, from the left', 'Reaches', 'Place'];
  const shown = async (kind: string): Promise<string[]> => {
    await give('Kind', kind);
    return fields.filter((field) => labels().some((label) => label.startsWith(field)));
  };
  expect(await shown('linear')).toEqual(['Angle', 'Place']);
  expect(await shown('radial')).toEqual(['Middle, from the left', 'Reaches', 'Place']);
  expect(await shown('conic')).toEqual(['Angle', 'Middle, from the left', 'Place']);
  expect(await shown('diamond')).toEqual(['Middle, from the left', 'Reaches', 'Place']);
  expect(await shown('checks')).toEqual(['Angle', 'Gap']);
  expect(await shown('dots')).toEqual(['Angle', 'Gap', 'Thickness']);
  expect(await shown('color')).toEqual([]);
  // Without one, there is only the button to choose it
  expect(await shown('picture')).toEqual(['Angle']);
});
test('a picture says how it lies, and has a size for each only side by side', async () => {
  const image = encodeURIComponent('data:image/svg+xml,%3Csvg/%3E');
  const { paints } = await opened(`picture w40 h20 i${image} 0:#ff0000`);
  expect(labels()).not.toContainEqual(expect.stringContaining('Size of each'));
  await give('Lies', 'tile');
  await give('Size of each', '50');
  expect(paints()[0]).toMatchObject({ as: 'picture', fit: 'tile', scale: 0.5 });
  await give('Lies', 'cover');
  expect(paints()[0]).not.toHaveProperty('fit');
  // Another kind has the color that was there before
  await give('Kind', 'dots');
  expect(paints()[0]?.stops[0]?.color).toBe('#ff0000');
});
test('the middle and the reach are given as numbers, and the usual ones are not kept', async () => {
  const { paints } = await opened('radial 0:#ff0000 1:#0000ff');
  await give('Middle, from the left', '25');
  await give('Middle, from the top', '80');
  await give('Reaches', '150');
  expect(paints()[0]).toMatchObject({ across: 0.25, down: 0.8, reach: 1.5 });
  await give('Middle, from the left', '50');
  await give('Middle, from the top', '50');
  await give('Reaches', '100');
  expect(Object.keys(paints()[0] ?? {})).not.toContain('across');
  expect(Object.keys(paints()[0] ?? {})).not.toContain('reach');
});
test('the button puts the handles on the drawing, and puts them away', async () => {
  await opened('radial 0:#ff0000 0.5:#00ff00 1:#0000ff');
  expect(handles()).toEqual([]);
  await click(PULL);
  expect(handles()).toEqual(['0', '1', '2', 'middle', 'end']);
  expect(isPulled()).toBe('true');
  await click(PULL);
  expect(handles()).toEqual([]);
  await click(PULL);
  canvas().focus();
  await key('Escape');
  expect(handles()).toEqual([]);
  // Escape took the handles away, and not the choice
  expect(isPulled()).toBe('false');
});
test('a pull changes the fields too, and is one step to undo', async () => {
  const { paints, undo } = await opened('radial 0:#ff0000 1:#0000ff');
  await click(PULL);
  await pull('middle', [
    [60, 30],
    [90, 30],
  ]);
  const { across = 0 } = paints()[0] ?? {};
  expect(across).toBeCloseTo(0.75);
  const values = all(`${PART} input`).map((it) => it instanceof HTMLInputElement && it.value);
  expect(values).toContain('75');
  await undo();
  expect(paints()[0]?.across).toBeUndefined();
});
test('the end turns a gradient, and with Shift in steps of 15 degrees', async () => {
  const { paints } = await opened('linear 90 0:#ff0000 1:#0000ff');
  await click(PULL);
  expect(handles()).toEqual(['0', '1', 'end']);
  await pull(
    'end',
    [
      [120, 30],
      [110, 58],
    ],
    true,
  );
  expect((paints()[0]?.angle ?? 1) % 15).toBe(0);
  await pull('1', [
    [100, 50],
    [70, 40],
  ]);
  expect(paints()[0]?.stops[1]?.at).toBeLessThan(1);
});
test('it is there for one shape, and only for a gradient', async () => {
  await opened('dots 0:#ff0000|linear 0:#ff0000 1:#0000ff');
  expect(all(`${PART} button`).filter((it) => it.textContent === PULL)).toHaveLength(1);
  await click(PULL);
  await press(thing('b'), 340, 20);
  expect(handles()).toEqual([]);
  canvas().focus();
  await key('a', { ctrlKey: true });
  expect(all(`${PART} button`).filter((it) => it.textContent === PULL)).toHaveLength(0);
});
