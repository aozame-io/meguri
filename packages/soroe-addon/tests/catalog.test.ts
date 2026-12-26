/** The catalog around the editor: its parts and props, and what is said to a story in a frame about them. */
import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { ScreenAsk } from '../../core/src/editor/screens';
import { ADDRESS, serveCatalog } from '../../core/tests/catalogSamples';
import type { homeCatalog, screens } from '../src/catalog';

setupDom();

const STORY = 'parts-button--primary';
/** What was changed in the frames, in order. */
let told: unknown[] = [];
let asked: unknown[] = [];
/** What Soroe has a frame load from the beginning. */
let first = '';
let loaded: Record<string, unknown> = {};

let addon: { homeCatalog: typeof homeCatalog; screens: typeof screens };
let stop = (): void => undefined;
beforeAll(async () => {
  // Soroe has it only inside of a catalog that runs; `browser.test.ts` tries it with the real one
  await mock.module('@soroe/soroe/preview-api', () => ({
    indexEntries: () => [
      { id: STORY, type: 'story', title: 'Parts/Button', name: 'Primary' },
      { id: 'parts-button--docs', type: 'docs', title: 'Parts/Button', name: 'Docs' },
    ],
    loadStory: (id: string) => Promise.resolve(loaded[id]),
    storyFrame(id: string, options: unknown) {
      asked.push([id, options]);
      const frame = document.createElement('iframe');
      // happy-dom loads no address, and says so for each
      frame.srcdoc = '';
      if (first !== '') frame.src = first;
      return frame;
    },
    updateFrameArgs(frame: HTMLIFrameElement, args: unknown) {
      told.push([frame, 'update', args]);
    },
    resetFrameArgs(frame: HTMLIFrameElement, keys: unknown) {
      told.push([frame, 'reset', keys]);
    },
  }));
  addon = await import('../src/catalog');
});
beforeEach(() => {
  told = [];
  asked = [];
  first = '';
  loaded = {};
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
  document.head.replaceChildren();
});

/** A shape that shows the story, and the way to give it other props. */
function shown(name: string, props: ScreenAsk['props'] = {}) {
  let set: (next: ScreenAsk['props']) => void = () => undefined;
  const element = addon.screens(name, {
    catalog: undefined,
    props,
    follow(next) {
      set = next;
    },
  });
  if (element === undefined) throw new Error('nothing is shown');
  document.body.append(element);
  return { element, set: (next: ScreenAsk['props']) => set(next) };
}

describe('a story in a frame', () => {
  test('has its props from the beginning', () => {
    const { element } = shown(STORY, { label: 'カートに入れる' });
    expect(element.title).toBe('Parts/Button: Primary');
    expect(asked).toEqual([[STORY, { until: undefined, args: { label: 'カートに入れる' } }]]);
    expect(told).toEqual([]);
  });
  test('says how large it is, as an embedded one does', () => {
    first = 'http://localhost:6006/iframe.html?id=a';
    const { element } = shown(STORY);
    expect(element.getAttribute('src')).toBe('http://localhost:6006/iframe.html?id=a&embed=true');
    // One with a play function has no address yet: Soroe loads it so by itself
    first = '';
    expect(shown(STORY).element.getAttribute('src')).toBeNull();
  });
  test('hears only what is new, and goes back to its own where a prop is taken away', () => {
    const { element, set } = shown(STORY, { label: 'A', size: 1 });
    set({ label: 'A', size: 1 });
    expect(told).toEqual([]);
    set({ label: 'B', size: 1 });
    expect(told.splice(0)).toEqual([[element, 'update', { label: 'B', size: 1 }]]);
    set({ label: 'B' });
    expect(told.splice(0)).toEqual([[element, 'reset', ['size']]]);
    set({ size: 0 });
    expect(told.splice(0)).toEqual([
      [element, 'reset', ['label']],
      [element, 'update', { size: 0 }],
    ]);
    set({});
    expect(told).toEqual([[element, 'reset', ['size']]]);
  });
  test('may stop after some of its interactions', () => {
    shown(`${STORY}#2`);
    shown(STORY);
    expect(asked).toEqual([
      [STORY, { until: 2, args: {} }],
      [STORY, { until: undefined, args: {} }],
    ]);
  });
  test.each(['parts-button--gone', 'parts-button--docs', '', '../secret', 'https://x.example'])(
    'the name %j out of a file opens no frame, and the page says so',
    (name) => {
      const { element } = shown(name);
      expect(asked).toEqual([]);
      expect(element.tagName).toBe('P');
      expect(element.textContent).toContain(name);
    },
  );
});

describe('the catalog itself', () => {
  const at = (address: string): void => {
    const base = document.createElement('base');
    base.href = address;
    document.head.append(base);
    ({ stop } = serveCatalog());
  };
  test('has the parts of the page around it, without an address, and takes any text', async () => {
    at(`${ADDRESS}iframe.html`);
    const home = await addon.homeCatalog('This catalog');
    expect(home).toMatchObject({ address: '', name: 'This catalog', takesAll: true });
    expect(home?.parts.map(({ name }) => name)).toEqual(['Button', 'Shop']);
  });
  test('knows what each story really gives, beside what the types say', async () => {
    at(ADDRESS);
    const args = { label: 'Worked out', wide: true, lines: ['a'] };
    loaded = { [STORY]: { id: STORY, args, argTypes: { wide: {}, tone: { control: false } } } };
    const home = await addon.homeCatalog('x');
    const details = await home?.details('parts-button');
    expect(details?.props.map(({ name }) => name)).toEqual([
      'label',
      'tone',
      'count',
      'disabled',
      'icon',
      'wide',
    ]);
    expect(details?.stories.get(STORY)?.given).toEqual({ label: 'Worked out', wide: true });
    // One that could not be loaded keeps what its code says
    expect(details?.stories.get('parts-button--danger')?.given).toEqual({
      label: 'Empty',
      tone: 'danger',
    });
  });
  test('is left out where it cannot be read, and the stories are still shown', async () => {
    at('https://elsewhere.example/');
    expect(await addon.homeCatalog('x')).toBeUndefined();
    expect(shown(STORY).element.tagName).toBe('IFRAME');
  });
});
