/** Which parts of the panels are drawn again, and how often: counted, as the time that it takes is another on each machine. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { LAYER, thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, key, open } from './editorStage';

setupDom();
afterEach(clear);

/** An editor that counts how often a line of the list is drawn, and how often the list of shapes is. */
async function counted() {
  const drawn = { lines: 0 };
  const ids = ['a', 'b', 'c', 'd', 'e'];
  // Wide enough for all tools of the bar
  await open(
    {
      defaultDiagram: drawing(ids.map((id) => made(thingId(id), [80, 40], { parent: LAYER }))),
      words: {
        hideEntry(name) {
          drawn.lines += 1;
          return `Hide ${name}`;
        },
      },
    },
    1400,
  );
  await waitFor(() => all('[data-entry="a"]').length > 0);
  await flush();
  return drawn;
}
/** Where the panel on the right says that the chosen shape is. */
const placed = (): number =>
  Number(one('section[aria-label="Position and size"] input').getAttribute('value'));
/** How far a key moves it: to the next line of the grid. */
const STEP = 10;
const scale = (): string => one('[title="Zoom to 100%"]').textContent;

test('the wheel changes the scale that is shown, and draws nothing else of the panels', async () => {
  const drawn = await counted();
  const [before, was] = [drawn.lines, scale()];
  one('[aria-label="Zoom in"]').click();
  await waitFor(() => scale() !== was);
  await flush();
  expect(drawn.lines).toBe(before);
});

test('a step of an edit draws only the lines of the list that are others now', async () => {
  const drawn = await counted();
  one('[data-entry="b"] button').click();
  canvas().focus();
  await flush();
  const before = drawn.lines;
  const was = placed();
  await key('ArrowRight');
  await waitFor(() => placed() !== was);
  // Each line asks for its name twice, for the title and for a screen reader
  expect(drawn.lines - before).toBe(2);
});

test('keys that come faster than the panels are drawn get one turn, and the panels show the last of them', async () => {
  const drawn = await counted();
  one('[data-entry="b"] button').click();
  canvas().focus();
  await flush();
  const before = drawn.lines;
  const was = placed();
  await Promise.all(Array.from({ length: 5 }, () => key('ArrowRight')));
  await waitFor(() => placed() === was + 5 * STEP);
  expect(drawn.lines - before).toBe(2);
});
