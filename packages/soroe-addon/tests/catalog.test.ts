/** The catalog around the editor: its parts and props, and what is said to a story in a frame about them. */
import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { ScreenAsk } from '../../core/src/editor/screens';
import { ADDRESS, serveCatalog } from '../../core/tests/catalogSamples';
import type { homeCatalog, screens } from '../src/catalog';

setupDom();

const STORY = 'parts-button--primary';
/** What was said to the frames, in order. */
let told: unknown[] = [];
let asked: unknown[] = [];
let loaded: Record<string, unknown> = {};
const saying = {
  postMessage(message: unknown, origin: string) {
    told.push([message, origin]);
  },
};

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
      Object.defineProperty(frame, 'contentWindow', { value: saying });
      return frame;
    },
  }));
  addon = await import('../src/catalog');
});
beforeEach(() => {
  told = [];
  asked = [];
  loaded = {};
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
  document.head.replaceChildren();
});

type Heard = { type: string; source?: unknown; origin?: string; soroe?: unknown };
/** A message as the page gets it, from the story in the frame if nothing else is said. */
function hear({ type, source = saying, origin = location.origin, soroe = true }: Heard): void {
  const event = new MessageEvent('message', { origin, data: { soroe, type } });
  Object.defineProperty(event, 'source', { value: source });
  dispatchEvent(event);
}
const update = (args: object): unknown => [
  { soroe: true, type: 'updateArgs', args },
  'http://localhost:6006',
];
const reset = (...keys: string[]): unknown => [
  { soroe: true, type: 'resetArgs', keys },
  'http://localhost:6006',
];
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
  test('gets its props once it is drawn, and not before', () => {
    const { element } = shown(STORY, { label: 'カートに入れる' });
    expect(element.title).toBe('Parts/Button: Primary');
    hear({ type: 'previewReady' });
    expect(told).toEqual([]);
    hear({ type: 'storyRendered' });
    expect(told).toEqual([update({ label: 'カートに入れる' })]);
    // It says so after each change, too: that must not go round in circles
    hear({ type: 'storyRendered' });
    expect(told).toHaveLength(1);
  });
  test('one without props is told nothing', () => {
    shown(STORY);
    hear({ type: 'storyRendered' });
    expect(told).toEqual([]);
  });
  test('hears only what is new, and goes back to its own where a prop is taken away', () => {
    const { set } = shown(STORY, { label: 'A', size: 1 });
    // The last of those that came before it was drawn
    set({ label: 'B', size: 1 });
    expect(told).toEqual([]);
    hear({ type: 'storyRendered' });
    set({ label: 'B', size: 1 });
    expect(told.splice(0)).toEqual([update({ label: 'B', size: 1 })]);
    set({ label: 'B' });
    expect(told.splice(0)).toEqual([reset('size')]);
    set({ size: 0 });
    expect(told.splice(0)).toEqual([reset('label'), update({ size: 0 })]);
    set({});
    expect(told).toEqual([reset('size')]);
  });
  test('gets them again after it was loaded anew', () => {
    shown(STORY, { label: 'A' });
    hear({ type: 'storyRendered' });
    hear({ type: 'previewReady' });
    hear({ type: 'storyRendered' });
    expect(told).toEqual([update({ label: 'A' }), update({ label: 'A' })]);
  });
  test.each<[string, Heard]>([
    ['another site', { type: 'storyRendered', origin: 'https://elsewhere.example' }],
    ['another frame', { type: 'storyRendered', source: { postMessage: () => undefined } }],
    ['nobody', { type: 'storyRendered', source: null }],
    ['something that is not Soroe', { type: 'storyRendered', soroe: false }],
    ['the story, about something else', { type: 'storyMissing' }],
  ])('a word from %s changes nothing', (_, heard) => {
    shown(STORY, { label: 'A' });
    hear(heard);
    expect(told).toEqual([]);
  });
  test('nothing listens any more for one that has left the page', () => {
    const { element } = shown(STORY, { label: 'A' });
    hear({ type: 'previewReady' });
    element.remove();
    // The first word after that is the last one it hears
    hear({ type: 'previewReady' });
    document.body.append(element);
    hear({ type: 'storyRendered' });
    expect(told).toEqual([]);
  });
  test('may stop after some of its interactions', () => {
    shown(`${STORY}#2`);
    shown(STORY);
    expect(asked).toEqual([
      [STORY, { until: 2 }],
      [STORY, { until: undefined }],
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
