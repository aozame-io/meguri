/** The timeline below the drawing, and the part of the panel that says how a shape moves. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { Diagram, Shape } from '../../core/src/model';
import type { Motion } from '../../core/src/motion';
import { framesByHand, type Frames } from '../../core/tests/frames';
import { LAYER, thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import {
  clear,
  click,
  drag,
  key,
  open,
  pointer,
  press,
  shape,
  thing,
  type Opened,
} from './editorStage';

setupDom();
let frames: Frames | undefined;
afterEach(() => {
  frames?.restore();
  frames = undefined;
  clear();
});

const slide: Motion = {
  length: 1000,
  keys: {
    x: [
      { at: 0, to: 0 },
      { at: 400, to: 40 },
      { at: 1000, to: 100, ease: 'even' },
    ],
  },
};
const page = (motion?: Motion): Diagram =>
  drawing([
    made(thingId('a'), [100, 60], { parent: LAYER, motion }),
    made(thingId('b'), [100, 60], { parent: LAYER, box: { x: 300, y: 0, width: 100, height: 60 } }),
  ]);
const motionPart = 'section[aria-label="Motion"]';
const timeline = 'section[aria-label="Timeline"]';
let editor: Opened;
const begun = async (motion?: Motion): Promise<void> => {
  editor = await open({ defaultDiagram: page(motion) });
  await press(thing('a'), 50, 10);
};
/** With the times open: a row that is 1000 pixels wide stands for a second. */
const timed = async (motion: Motion = slide): Promise<void> => {
  await begun(motion);
  await click('Edit the times…');
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 20);
};
const now = (id = 'a'): Shape => shape(editor.now(), id);
const xKeys = (): (readonly [number, number])[] =>
  now().motion?.keys.x?.map(({ at, to }) => [at, to] as const) ?? [];
const keysShown = (): HTMLElement[] => all(`${timeline} li button[aria-pressed]`);
const keyAt = (at: number): HTMLElement => {
  const found = keysShown()[at];
  if (found !== undefined) return found;
  throw new Error(`no key ${String(at)}`);
};
const fieldOf = (label: string, within: string): HTMLInputElement | HTMLSelectElement => {
  const row = all(`${within} label`).find(({ textContent }) => textContent.startsWith(label));
  const field = row?.querySelector('input, select');
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) return field;
  throw new Error(`no field ${label}`);
};
const fill = async (label: string, value: string, within = motionPart): Promise<void> => {
  const field = fieldOf(label, within);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const slider = (): HTMLInputElement => {
  const found = one(`${timeline} input[type="range"]`);
  if (found instanceof HTMLInputElement) return found;
  throw new Error('no slider');
};
const goTo = async (time: number): Promise<void> => {
  slider().value = String(time);
  slider().dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
/** Where the shape is drawn now. */
const drawnAt = (id = 'a'): number =>
  Number(/translate\((-?[\d.]+)/u.exec(thing(id).getAttribute('transform') ?? '')?.[1]);

test('a shape gets one of the motions, how long it lasts, and whether it begins again', async () => {
  await begun();
  expect(now().motion).toBeUndefined();
  await fill('Moves', 'turn');
  expect(now().motion?.keys.turn?.at(-1)?.to).toBe(360);
  expect(now().motion?.again).toBe('loop');
  await fill('Lasts', '4');
  expect(now().motion?.length).toBe(4000);
  // The keys go with the length, so it is still the same motion
  expect(now().motion?.keys.turn?.at(-1)?.at).toBe(4000);
  expect(fieldOf('Moves', motionPart).value).toBe('turn');
  await fill('Repeats', 'once');
  expect(now().motion?.again).toBeUndefined();
  expect(fieldOf('Moves', motionPart).value).toBe('own');
  await fill('Moves', 'none');
  expect(now().motion).toBeUndefined();
  expect(all(timeline)).toHaveLength(0);
});

test('the timeline opens from the panel, and closes with the drawing as it was', async () => {
  await begun(slide);
  const before = drawnAt();
  await click('Edit the times…');
  await waitFor(() => all(timeline).length === 1);
  await goTo(1000);
  expect(drawnAt() - before).toBe(100);
  await click('Close the timeline');
  expect(all(timeline)).toHaveLength(0);
  expect(drawnAt()).toBe(before);
  await click('Edit the times…');
  await click('Edit the times…');
  expect(all(timeline)).toHaveLength(0);
  expect(editor.edits()).toBe(0);
});

test('without a motion on the page it says how to make one, and cannot play', async () => {
  await begun();
  await click('Edit the times…');
  expect(one(timeline).textContent).toContain('Nothing moves on this page yet');
  const play = one(`${timeline} button[aria-label="Play the motions"]`);
  expect(play.hasAttribute('disabled')).toBe(true);
});

test('each key has a button that says what it is, and shows its time', async () => {
  await timed();
  expect(keysShown().map((button) => button.getAttribute('aria-label'))).toEqual([
    'Across 0 at 0.00 s',
    'Across 40 at 0.40 s',
    'Across 100 at 1.00 s',
  ]);
  const before = drawnAt();
  keyAt(1).click();
  await flush();
  expect(keyAt(1).getAttribute('aria-pressed')).toBe('true');
  expect(slider().value).toBe('400');
  expect(slider().getAttribute('aria-valuetext')).toBe('0.40 s');
  expect(drawnAt() - before).toBe(40);
});

test('a key gets another speed, and goes away with its button', async () => {
  await timed();
  keyAt(1).click();
  await flush();
  await fill('Speed', 'spring', timeline);
  expect(now().motion?.keys.x?.[1]).toEqual({ at: 400, to: 40, ease: 'spring' });
  await click('Remove this key');
  expect(xKeys()).toEqual([
    [0, 0],
    [1000, 100],
  ]);
  expect(all(`${timeline} button[aria-label="Remove this key"]`)).toHaveLength(0);
});

test('the arrow keys move a key in time, and Delete takes it away', async () => {
  await timed();
  keyAt(1).focus();
  await key('ArrowRight');
  expect(xKeys()[1]).toEqual([450, 40]);
  await key('ArrowLeft');
  await key('ArrowLeft');
  expect(xKeys()[1]).toEqual([350, 40]);
  // Another key is for whoever listens to it
  expect(await key('ArrowUp')).toBe(false);
  await key('Delete');
  expect(xKeys()).toEqual([
    [0, 0],
    [1000, 100],
  ]);
});

test('a key stays between the ones beside it', async () => {
  await timed({
    length: 1000,
    keys: {
      x: [
        { at: 0, to: 0 },
        { at: 30, to: 5 },
        { at: 60, to: 9 },
      ],
    },
  });
  keyAt(1).focus();
  await key('ArrowRight');
  expect(xKeys()[1]).toEqual([50, 5]);
  await key('ArrowLeft');
  expect(xKeys()[1]).toEqual([10, 5]);
  keyAt(2).focus();
  await key('ArrowLeft');
  expect(xKeys()[2]).toEqual([20, 9]);
});

test('a drag moves a key along, back to where it was too, and is one step to undo', async () => {
  await timed();
  const from = keyAt(1);
  pointer('pointerdown', from, [400, 5]);
  // So little is a press
  pointer('pointermove', document.body, [402, 5]);
  expect(editor.edits()).toBe(0);
  pointer('pointermove', document.body, [600, 5]);
  await flush();
  expect(xKeys()[1]).toEqual([600, 40]);
  pointer('pointermove', document.body, [400, 5]);
  await flush();
  expect(xKeys()[1]).toEqual([400, 40]);
  pointer('pointermove', document.body, [2000, 5]);
  await flush();
  expect(xKeys()[1]).toEqual([990, 40]);
  pointer('pointerup', document.body, [2000, 5]);
  pointer('pointermove', document.body, [100, 5]);
  await flush();
  expect(xKeys()[1]).toEqual([990, 40]);
  await click('Undo');
  expect(xKeys()[1]).toEqual([400, 40]);
});

test('what is moved while it records is a key, and otherwise the whole of it moves', async () => {
  await timed();
  await goTo(700);
  const at = drawnAt();
  const box = now().box.x;
  await drag(thing('a'), [
    [120, 10],
    [140, 10],
    [150, 10],
  ]);
  expect(now().box.x).toBe(box + 30);
  expect(xKeys()).toHaveLength(3);
  expect(drawnAt()).toBe(at + 30);
  fieldOf('Record what I move', timeline).click();
  await flush();
  await drag(thing('a'), [
    [120, 10],
    [140, 10],
    [140, 10],
  ]);
  expect(now().box.x).toBe(box + 30);
  expect(xKeys()).toHaveLength(4);
  expect(xKeys()[2]?.[0]).toBe(700);
  expect(drawnAt()).toBe(at + 50);
});

test('the panel writes the values of the time that is shown', async () => {
  await timed();
  await goTo(600);
  await fill('Opacity', '50');
  expect(now().motion?.keys.opacity?.find(({ at }) => at === 600)?.to).toBe(0.5);
  await fill('Across', '12');
  expect(xKeys().find(([at]) => at === 600)).toEqual([600, 12]);
});

test('it plays, and stops with the same button', async () => {
  await timed();
  frames = framesByHand();
  await click('Play the motions');
  // The slider goes along once its effect has run, which waits for a picture or for a moment
  await waitFor(() => {
    frames?.go(10);
    return Number(slider().value) > 0;
  });
  frames.go(600);
  expect(drawnAt()).toBeGreaterThan(50);
  await waitFor(() => Number(slider().value) > 600);
  frames.go(600);
  await waitFor(() => all(`${timeline} button[aria-label="Play the motions"]`).length === 1);
  await click('Play the motions');
  frames.go(300);
  await flush();
  await click('Pause the motions');
  frames.go(10);
  const stopped = drawnAt();
  frames.go(300);
  expect(drawnAt()).toBe(stopped);
  expect(editor.edits()).toBe(0);
});

test('a name chooses its shape and shows the keys of it', async () => {
  await timed();
  expect(one(`${timeline} button[aria-expanded]`).getAttribute('aria-expanded')).toBe('true');
  one(`${timeline} button[aria-expanded]`).click();
  await flush();
  expect(keysShown()).toHaveLength(0);
  one(`${timeline} button[aria-expanded]`).click();
  await flush();
  expect(keysShown()).toHaveLength(3);
});
