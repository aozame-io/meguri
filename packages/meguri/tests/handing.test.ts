/** The panel for whoever builds a drawing: what is ready, notes, distances that stay, colors, and an earlier file. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { writeOwn } from '../../core/src/file/ownWrite';
import { richOf, type Diagram, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, click, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const at = (id: string, x: number, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [100, 40], {
    parent: thingId('layer'),
    box: { x, y: 0, width: 100, height: 40 },
    ...change,
  });
const pair = drawing([at('a', 0), at('b', 130, { text: richOf('Send') })]);
const part = (name: string): HTMLElement => one(`section[aria-label="${name}"]`);
const has = (name: string): boolean => all(`section[aria-label="${name}"]`).length > 0;
const tick = async (label: string): Promise<void> => {
  const found = all('label').find((each) => each.textContent.trim() === label);
  const field = found?.querySelector('input');
  if (field === null || field === undefined) throw new Error(`no ${label}`);
  field.click();
  await flush();
};
const write = async (field: HTMLTextAreaElement, text: string): Promise<void> => {
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const signs = (name: string): Element[] => all(`.meguri-over [data-part="${name}"]`);
const texts = (name: string): string[] =>
  signs(name).flatMap((sign) => [...sign.querySelectorAll('text')].map((el) => el.textContent));
const compareWith = async (diagram: Diagram | string): Promise<void> => {
  const field = one('section[aria-label="What has changed"] input[type="file"]');
  const text = typeof diagram === 'string' ? diagram : writeOwn(diagram);
  Object.defineProperty(field, 'files', {
    value: [new File([text], 'a.megu')],
    configurable: true,
  });
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};

test('a shape is marked as ready, and the list goes to it', async () => {
  const editor = await open({ defaultDiagram: pair });
  await click('Measures and CSS');
  expect(has('Ready to build')).toBeFalse();
  await press(thing('b'), 180, 20);
  await tick('Ready to build');
  expect(shape(editor.now(), 'b').ready).toBeTrue();
  expect(signs('ready')).toHaveLength(1);
  // Nothing is chosen any more
  await press(canvas(), 60, 300);
  part('Ready to build').querySelector('button')?.click();
  await flush();
  expect(part('Position and size').textContent).toContain('130 px');
  await tick('Ready to build');
  expect(shape(editor.now(), 'b').ready).toBeUndefined();
  expect(signs('ready')).toHaveLength(0);
});

test('a note is written, and seen on the drawing while the panel is open', async () => {
  const editor = await open({ defaultDiagram: pair });
  await press(thing('a'), 50, 20);
  await click('Measures and CSS');
  const field = part('For whoever builds it').querySelector('textarea');
  if (field === null) throw new Error('no field');
  await write(field, 'Opens the menu');
  await tick('Size');
  expect(shape(editor.now(), 'a').note).toEqual({ text: 'Opens the menu', tells: ['size'] });
  expect(texts('note')).toEqual(['Opens the menu', 'width: 100px', 'height: 40px']);
  // Another shape has a note of its own
  await press(thing('b'), 180, 20);
  expect(part('For whoever builds it').querySelector('textarea')?.value).toBe('');
  await press(thing('a'), 50, 20);
  expect(part('For whoever builds it').querySelector('textarea')?.value).toBe('Opens the menu');
  await click('Measures and CSS');
  await waitFor(() => signs('note').length === 0);
});

test('a distance stays on the drawing, and is taken away again', async () => {
  const editor = await open({ defaultDiagram: pair });
  await click('Measures and CSS');
  await press(thing('a'), 50, 20);
  await press(thing('b'), 180, 20, { shiftKey: true });
  await tick('Keep on the drawing');
  expect(editor.now().pages[0]?.measures).toEqual([{ from: thingId('a'), to: thingId('b') }]);
  await press(canvas(), 60, 300);
  expect(texts('measure')).toEqual(['30']);
  await press(thing('b'), 180, 20);
  await press(thing('a'), 50, 20, { shiftKey: true });
  await tick('Keep on the drawing');
  expect(editor.now().pages[0]?.measures).toBeUndefined();
});

test('the colors of the CSS are written in another way, also after the panel was closed', async () => {
  await open({ defaultDiagram: pair });
  await press(thing('a'), 50, 20);
  await click('Measures and CSS');
  expect(one('pre').textContent).toContain('background: #ffffff;');
  const choice = part('CSS').querySelector('select');
  if (choice === null) throw new Error('no choice');
  choice.value = 'hsl';
  choice.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(one('pre').textContent).toContain('background: hsl(0 0% 100%);');
  await click('Measures and CSS');
  await click('Measures and CSS');
  expect(one('pre').textContent).toContain('background: hsl(0 0% 100%);');
});

test('with `readOnly` the note and the mark are read, and nothing can be changed', async () => {
  const things = [
    at('a', 0, { ready: true, note: { text: 'Mind the gap', tells: [] } }),
    at('b', 130),
  ];
  await open({ defaultDiagram: drawing(things), readOnly: true });
  await click('Measures and CSS');
  await press(thing('a'), 50, 20);
  expect(part('For whoever builds it').textContent).toContain('Mind the gap');
  expect(part('For whoever builds it').querySelectorAll('input, textarea')).toHaveLength(0);
  expect(texts('note')).toEqual(['Mind the gap']);
  await press(thing('b'), 180, 20);
  expect(has('For whoever builds it')).toBeFalse();
  await press(thing('a'), 50, 20, { shiftKey: true });
  expect(part('Distance').querySelectorAll('input')).toHaveLength(0);
});

describe('an earlier file', () => {
  const was = drawing([at('a', 0, { text: richOf('Old') }), at('c', 300, { text: richOf('Bye') })]);
  test('what is not the same is listed, and a press goes to it', async () => {
    const editor = await open({ defaultDiagram: pair });
    await click('Measures and CSS');
    await compareWith(was);
    await waitFor(() => part('What has changed').textContent.includes('3 changes'));
    const items = [...part('What has changed').querySelectorAll('li')].map((el) => el.textContent);
    expect(items).toEqual(['Rectangle Changed: text', 'Send New', 'Bye Gone']);
    expect(signs('glow')).toHaveLength(2);
    part('What has changed').querySelector<HTMLElement>('li button')?.click();
    await flush();
    expect(part('Position and size').textContent).toContain('100 px');
    expect(part('What has changed').querySelector('pre')?.textContent).toContain('text-align');
    await click('Stop comparing');
    expect(signs('glow')).toHaveLength(0);
    expect(editor.edits()).toBe(0);
  });
  test('one change at a time goes back, and the button is only at the one that is chosen', async () => {
    const editor = await open({ defaultDiagram: pair });
    await click('Measures and CSS');
    await compareWith(was);
    await waitFor(() => part('What has changed').textContent.includes('3 changes'));
    const pick = async (text: string): Promise<void> => {
      const found = [...part('What has changed').querySelectorAll('li button')];
      const item = found.find((each) => each.textContent.startsWith(text));
      if (!(item instanceof HTMLElement)) throw new Error(`no ${text}`);
      item.click();
      await flush();
    };
    expect(part('What has changed').textContent).not.toContain('Put this back');
    await pick('Bye');
    await pick('Put this back');
    expect(shape(editor.now(), 'c').text).toEqual(richOf('Bye'));
    expect(part('What has changed').textContent).toContain('2 changes');
    await pick('Send');
    await pick('Put this back');
    await pick('Rectangle');
    await pick('Put this back');
    expect(part('What has changed').textContent).toContain('Nothing has changed.');
    expect(editor.edits()).toBe(3);
  });
  test('the same drawing has no changes, and what is no drawing says so', async () => {
    await open({ defaultDiagram: pair });
    await click('Measures and CSS');
    await compareWith(pair);
    await waitFor(() => part('What has changed').textContent.includes('Nothing has changed.'));
    await compareWith('no drawing');
    await waitFor(() => part('What has changed').querySelector('[role="alert"]') !== null);
  });
});

test('what an app gives as an earlier state is compared at once, without a file', async () => {
  const later = drawing([at('a', 0), at('b', 130, { text: richOf('Send now') }), at('c', 260)]);
  await open({ diagram: later, earlier: pair, readOnly: true });
  await waitFor(() => has('What has changed'));
  expect(part('What has changed').textContent).toContain('2');
  expect(all('section[aria-label="What has changed"] input[type="file"]')).toHaveLength(0);
  expect(all('section[aria-label="What has changed"] li').length).toBe(2);
});
