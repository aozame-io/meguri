/** The part of the panel that says how the next screen comes, and the button to try pages of one's own frames. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newLine } from '../../core/src/file/fresh';
import { endAt, type Line } from '../../core/src/model';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, thing, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const page = (container: boolean) =>
  drawing([
    made('first', [100, 100], { parent: 'layer', container }),
    made('last', [100, 100], {
      parent: 'layer',
      container,
      box: { x: 300, y: 0, width: 100, height: 100 },
    }),
    { ...newLine('layer', endAt('first'), endAt('last'), 'straight'), id: 'way' },
  ]);
const wayIn = ({ now }: Opened): Line => {
  const line = thingsOf(now()).find(({ id }) => id === 'way');
  if (line?.kind !== 'line') throw new Error('no line');
  return line;
};
async function choose(at: number, value: string): Promise<void> {
  const list = all('section[aria-label="While you try the screens"] select')[at];
  if (!(list instanceof HTMLSelectElement)) throw new Error('no list');
  list.value = value;
  list.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

test('a line between two frames says how the next one comes', async () => {
  const opened = await open({ defaultDiagram: page(true) });
  expect(all('button[aria-label="Try the screens"]')).toHaveLength(1);
  await press(thing('way'), 200, 50);
  await choose(0, 'over');
  expect(wayIn(opened).passage).toEqual({ as: 'over', side: undefined, time: 300 });
  await choose(1, 'bottom');
  expect(wayIn(opened).passage?.side).toBe('bottom');
  // The side of one kind says nothing for another
  await choose(0, 'push');
  expect(wayIn(opened).passage).toEqual({ as: 'push', side: undefined, time: 300 });
  await choose(0, 'none');
  expect(wayIn(opened).passage).toBeUndefined();
});

test('a line between shapes that are no screens has nothing to say about it', async () => {
  await open({ defaultDiagram: page(false) });
  expect(all('button[aria-label="Try the screens"]')).toHaveLength(0);
  await press(thing('way'), 200, 50);
  expect(one('aside section').getAttribute('aria-label')).not.toBeNull();
  expect(all('section[aria-label="While you try the screens"]')).toHaveLength(0);
});

describe('what begins a move, and how it goes', () => {
  const section = 'section[aria-label="While you try the screens"]';
  const rowOf = (label: string): HTMLElement | undefined =>
    all(`${section} label`).find((row) =>
      (row.querySelector('span')?.textContent ?? '').startsWith(label),
    );
  const field = (label: string): HTMLInputElement => {
    const input = rowOf(label)?.querySelector('input');
    if (!(input instanceof HTMLInputElement)) throw new Error(`no ${label}`);
    return input;
  };
  const chooseIn = async (label: string, value: string): Promise<void> => {
    const list = rowOf(label)?.querySelector('select');
    if (!(list instanceof HTMLSelectElement)) throw new Error(`no ${label}`);
    list.value = value;
    list.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
  };
  const type = async (label: string, value: string): Promise<void> => {
    const input = field(label);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  const opened = async (): Promise<Opened> => {
    const editor = await open({ defaultDiagram: page(true) });
    await press(thing('way'), 200, 50);
    return editor;
  };

  test('a press begins it, until something else is chosen', async () => {
    const editor = await opened();
    await chooseIn('Begins', 'drag');
    expect(wayIn(editor).trigger).toEqual({ on: 'drag' });
    await chooseIn('Begins', 'press');
    expect(wayIn(editor).trigger).toBeUndefined();
  });
  test('a key is the one that is pressed in the field', async () => {
    const editor = await opened();
    await chooseIn('Begins', 'key');
    const down = async (key: string): Promise<boolean> => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      field('Key').dispatchEvent(event);
      await flush();
      return event.defaultPrevented;
    };
    expect(await down('ArrowRight')).toBe(true);
    expect(wayIn(editor).trigger).toEqual({ on: 'key', key: 'ArrowRight' });
    await down(' ');
    expect(wayIn(editor).trigger).toEqual({ on: 'key', key: ' ' });
    expect(field('Key').value).toBe('Space');
    // These lead on from the field
    expect(await down('Tab')).toBe(false);
    expect(wayIn(editor).trigger).toEqual({ on: 'key', key: ' ' });
  });
  test('the time to wait is a sound one', async () => {
    const editor = await opened();
    await chooseIn('Begins', 'wait');
    expect(wayIn(editor).trigger).toEqual({ on: 'wait', time: 800 });
    await type('After', '1500');
    expect(wayIn(editor).trigger).toEqual({ on: 'wait', time: 1500 });
    await type('After', '5');
    expect(wayIn(editor).trigger).toEqual({ on: 'wait', time: 100 });
  });
  test('the speed, the color behind and whether it stays', async () => {
    const editor = await opened();
    await choose(0, 'over');
    await chooseIn('Speed', 'spring');
    expect(wayIn(editor).passage).toMatchObject({ as: 'over', ease: 'spring' });
    const [shade, keeps] = all(`${section} input[type="checkbox"]`);
    shade?.click();
    await flush();
    expect(wayIn(editor).passage?.shade).toBe('none');
    shade?.click();
    await flush();
    expect(wayIn(editor).passage?.shade).toBeUndefined();
    keeps?.click();
    await flush();
    expect(wayIn(editor).passage?.keeps).toBe(true);
    // Another kind has its own; the time and the speed go along
    await choose(0, 'push');
    expect(wayIn(editor).passage).toEqual({ as: 'push', time: 300, ease: 'spring' });
  });
  test('a menu can stand under what is pressed; a screen that pushes has only sides', async () => {
    await opened();
    await choose(0, 'over');
    const places = (): string[] =>
      [...(all(`${section} select`)[1]?.querySelectorAll('option') ?? [])].map(
        ({ value }) => value,
      );
    expect(places()).toContain('under');
    expect(places()).toHaveLength(10);
    await choose(0, 'push');
    expect(places()).toEqual(['right', 'left', 'top', 'bottom']);
  });
  test('a line that stays on its screen scrolls to its end, or does nothing', async () => {
    const inner = drawing([
      made('first', [300, 300], { parent: 'layer', container: true, clips: true }),
      made('a', [40, 40], { parent: 'first', box: { x: 10, y: 80, width: 40, height: 40 } }),
      made('b', [40, 40], { parent: 'first', box: { x: 200, y: 80, width: 40, height: 40 } }),
      { ...newLine('layer', endAt('a'), endAt('b'), 'straight'), id: 'way' },
    ]);
    const editor = await open({ defaultDiagram: inner });
    await press(thing('way'), 120, 100);
    const [ways] = all(`${section} select`);
    expect([...(ways?.querySelectorAll('option') ?? [])].map(({ value }) => value)).toEqual([
      'none',
      'scroll',
    ]);
    expect(all(`${section} select`)).toHaveLength(1);
    await choose(0, 'scroll');
    expect(wayIn(editor).passage).toEqual({ as: 'scroll', time: 300 });
    // Now it is a move, and something begins it
    expect(all(`${section} select`)).toHaveLength(2);
  });
  test('a shape on a screen can go back by itself', async () => {
    const editor = await open({ defaultDiagram: page(true) });
    await press(thing('first'), 50, 10);
    const deeds = () => {
      const shape = thingsOf(editor.now()).find(({ id }) => id === 'first');
      return shape?.kind === 'shape' ? shape.deeds : undefined;
    };
    const back = () => all(`${section} input[type="checkbox"]`)[0];
    back()?.click();
    await flush();
    expect(deeds()).toEqual([{ does: 'back' }]);
    await chooseIn('Begins', 'wait');
    expect(deeds()).toEqual([{ does: 'back', trigger: { on: 'wait', time: 800 } }]);
    back()?.click();
    await flush();
    expect(deeds()).toBeUndefined();
  });
  test('a shape beside the screens has nothing to go back to', async () => {
    await open({ defaultDiagram: page(false) });
    await press(thing('first'), 50, 50);
    expect(all(section)).toHaveLength(0);
  });
});
