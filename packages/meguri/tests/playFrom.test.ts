/** The lists in the window that tries the screens: which one to begin with, and what they are seen on. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const page = (...starts: readonly string[]): Diagram =>
  drawing(
    ['one', 'two', 'three'].map((id, i) =>
      made(thingId(id), [100, 100], {
        parent: thingId('layer'),
        name: id,
        container: true,
        clips: true,
        starts: starts.includes(id) || undefined,
        box: { x: i * 200, y: 0, width: 100, height: 100 },
      }),
    ),
  );
const tryIt = async (): Promise<void> => {
  one('button[aria-label="Try the screens"]').click();
  await waitFor(() => all('.meguri-play').length > 0);
};
const now = (): string | null | undefined => all('dialog [role="status"]')[0]?.textContent;
const listOf = (label: string): HTMLSelectElement => {
  const list = one(`dialog select[aria-label="${label}"]`);
  if (!(list instanceof HTMLSelectElement)) throw new Error(`no ${label}`);
  return list;
};
const choose = async (label: string, value: string): Promise<void> => {
  const list = listOf(label);
  list.value = value;
  list.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  // The next one is made with an effect
  await waitFor(() => now() !== '');
};
const namesIn = (label: string): string[] =>
  [...listOf(label).querySelectorAll('option')].map(({ textContent }) => textContent);

test('with several to begin with, there is a list of them', async () => {
  await open({ defaultDiagram: page('two', 'three') });
  await tryIt();
  expect([now(), namesIn('Begin with')]).toEqual(['two', ['two', 'three']]);
  await choose('Begin with', 'three');
  expect(now()).toBe('three');
});
test('the chosen one is the first in it', async () => {
  await open({ defaultDiagram: page('two', 'three') });
  await press(thing('one'), 50, 50);
  await tryIt();
  expect([now(), namesIn('Begin with')]).toEqual(['one', ['What was chosen', 'two', 'three']]);
  await choose('Begin with', 'two');
  expect(now()).toBe('two');
  await choose('Begin with', '');
  expect(now()).toBe('one');
});
test('with one or none, there is no list', async () => {
  await open({ defaultDiagram: page('two') });
  await tryIt();
  expect([now(), all('dialog select[aria-label="Begin with"]').length]).toEqual(['two', 0]);
});
test('a device goes around the screens, and they go on where they were', async () => {
  await open({ defaultDiagram: page('two', 'three') });
  await tryIt();
  await choose('Begin with', 'three');
  await choose('Seen on', 'tablet');
  expect([all('dialog [data-device="tablet"]').length, now()]).toEqual([1, 'three']);
  await choose('Seen on', 'none');
  expect(all('dialog [data-device="none"]')).toHaveLength(1);
});
test('the panel makes a screen one to begin with', async () => {
  const { now: diagram } = await open({ defaultDiagram: page() });
  await press(thing('three'), 450, 50);
  const box = all('section[aria-label="While you try the screens"] input[type="checkbox"]')[0];
  box?.click();
  await flush();
  const starting = (): string[] =>
    thingsOf(diagram()).flatMap((shape) =>
      shape.kind === 'shape' && shape.starts === true ? [shape.id] : [],
    );
  expect(starting()).toEqual(['three']);
  box?.click();
  await flush();
  expect(starting()).toEqual([]);
});
test('it closes from its bar, and can be opened again', async () => {
  await open({ defaultDiagram: page('two') });
  await tryIt();
  one('dialog[open] button[aria-label="Close"]').click();
  await waitFor(() => all('.meguri-play').length === 0);
  expect(all('dialog[open]')).toEqual([]);
  await tryIt();
  expect(now()).toBe('two');
});
