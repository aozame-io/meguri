/** The screens remember while they are tried: a press gives styles other values, and which way goes on is by them. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { ModeId, StyleId, sure } from '../src/brands';
import { plain, type Diagram, type Shape, type Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import { worthOf } from '../src/play/values';
import { click, down, hostOf, key, still, up, withPlaces } from './handSamples';
import { thingId, thingIds } from './ids';
import { all, line, one, pageOf, part, shape, PLAY_STYLES } from './playSamples';

setupDom();

const STYLES = PLAY_STYLES;

describe('while the screens are tried', () => {
  let player: Player | undefined;
  let restore: (() => void) | undefined;
  beforeEach(() => {
    restore = withPlaces();
  });
  afterEach(() => {
    player?.destroy();
    restore?.();
    document.body.replaceChildren();
  });
  let changes = 0;
  function open(...things: readonly Thing[]): Player {
    changes = 0;
    const page = pageOf(...things);
    const diagram: Diagram = { pages: [page], styles: STYLES, kept: undefined };
    player = createPlayer(hostOf(), {
      diagram,
      page,
      start: thingId('first'),
      onChange() {
        changes += 1;
      },
    });
    return player;
  }
  const button = (id: string, y: number, more: Partial<Shape>): Shape => ({
    ...part(id, 20, y),
    ...more,
  });
  const press = (label: string): void => {
    click(`.meguri-play:not([inert]) button[aria-label="${label}"]`);
  };
  const seen = (id: string): string | undefined =>
    all(`.meguri-play svg [data-thing="${id}"]`)[0]?.textContent;
  const now = (): string | undefined => player?.now()?.id;

  test('a press changes what goes by the style, and starting again brings it back', () => {
    const { canRestart, restart } = open(
      shape(thingId('first'), 0),
      button('greeting', 100, {
        text: [{ text: 'Hello' }],
        styled: { words: sure(StyleId, 'hello') },
      }),
      button('change', 200, {
        deeds: [{ does: 'set', style: sure(StyleId, 'hello'), to: 'Hi there' }],
      }),
    );
    expect([seen('greeting'), canRestart()]).toEqual(['Hello', false]);
    press('change');
    expect([seen('greeting'), canRestart(), changes]).toEqual(['Hi there', true, 1]);
    // It is that already
    press('change');
    expect(changes).toBe(1);
    restart();
    expect([seen('greeting'), canRestart()]).toEqual(['Hello', false]);
  });
  test('a shape says a number', () => {
    open(
      shape(thingId('first'), 0),
      button('sum', 100, { text: [{ text: '2' }], styled: { words: sure(StyleId, 'count') } }),
      button('more', 200, { deeds: [{ does: 'add', style: sure(StyleId, 'count'), by: 1 }] }),
    );
    press('more');
    press('more');
    expect(seen('sum')).toBe('4');
  });
  test('a switch shows and hides, and stays as it is on the next screen', () => {
    open(
      shape(thingId('first'), 0),
      button('sign', 100, { hidden: true, styled: { shown: sure(StyleId, 'agreed') } }),
      button('agree', 200, { deeds: [{ does: 'turn', style: sure(StyleId, 'agreed') }] }),
      button('next', 300, {}),
      shape(thingId('last'), 400),
      { ...part('other', 420, 100), hidden: true, styled: { shown: sure(StyleId, 'agreed') } },
      line('next', 'last'),
    );
    expect(seen('sign')).toBeUndefined();
    press('agree');
    expect(seen('sign')).toBe('sign');
    press('agree');
    expect(seen('sign')).toBeUndefined();
    press('agree');
    press('next');
    expect([now(), seen('other')]).toEqual(['last', 'other']);
  });
  test('a mode changes words and colors at once', () => {
    open(
      shape(thingId('first'), 0),
      button('greeting', 100, {
        text: [{ text: 'Hello' }],
        styled: { words: sure(StyleId, 'hello') },
      }),
      button('night', 200, { deeds: [{ does: 'mode', mode: sure(ModeId, 'night') }] }),
    );
    press('night');
    expect(seen('greeting')).toBe('Good night');
  });
  const checked = (): readonly Thing[] => [
    shape(thingId('first'), 0),
    button('agree', 200, { deeds: [{ does: 'turn', style: sure(StyleId, 'agreed') }] }),
    button('next', 300, {}),
    shape(thingId('done'), 400),
    shape(thingId('ask'), 800),
    line('next', 'ask'),
    line('next', 'done', { when: { style: sure(StyleId, 'agreed'), how: 'is', than: true } }),
  ];
  test('of two lines from a button, the one whose check holds goes before the one without', () => {
    const { moves, back } = open(...checked());
    expect(moves().map(({ to }) => to)).toEqual(thingIds('ask'));
    press('next');
    expect(now()).toBe('ask');
    back();
    press('agree');
    expect(moves().map(({ to }) => to)).toEqual(thingIds('done'));
    press('next');
    expect(now()).toBe('done');
  });
  test('where no check holds, the button leads nowhere', () => {
    open(...checked().filter(({ id }) => id !== 'next-ask'));
    expect(all('button[aria-label="next"]')).toHaveLength(0);
    press('agree');
    expect(all('button[aria-label="next"]')).toHaveLength(1);
  });
  test('one press does all that is said, one after the other, and then goes on', () => {
    open(
      shape(thingId('first'), 0),
      button('next', 300, {
        deeds: [
          { does: 'add', style: sure(StyleId, 'count'), by: 1 },
          { does: 'add', style: sure(StyleId, 'count'), by: 1 },
          {
            does: 'set',
            style: sure(StyleId, 'hello'),
            to: 'Not said',
            when: { style: sure(StyleId, 'count'), how: 'more', than: 9 },
          },
          { does: 'turn', style: sure(StyleId, 'agreed') },
        ],
      }),
      shape(thingId('last'), 400),
      line('next', 'last'),
      {
        ...part('few', 420, 100),
        deeds: [{ does: 'back', when: { style: sure(StyleId, 'count'), how: 'less', than: 4 } }],
      },
      {
        ...part('many', 420, 200),
        deeds: [{ does: 'back', when: { style: sure(StyleId, 'count'), how: 'is', than: 4 } }],
      },
      {
        ...part('text', 420, 300),
        text: [{ text: 'Hello' }],
        styled: { words: sure(StyleId, 'hello') },
      },
    );
    press('next');
    expect(now()).toBe('last');
    expect(all('.meguri-play button').map((el) => el.getAttribute('aria-label'))).toEqual(['many']);
    expect(seen('text')).toBe('Hello');
  });
  test('a button of the app beside the screen does the same', () => {
    const { moves, go } = open(
      shape(thingId('first'), 0, {
        deeds: [{ does: 'turn', style: sure(StyleId, 'agreed'), trigger: { on: 'key', key: 'n' } }],
      }),
      shape(thingId('last'), 400),
      { ...part('sign', 420, 100), hidden: true, styled: { shown: sure(StyleId, 'agreed') } },
      line('first', 'last', { trigger: { on: 'key', key: 'n' } }),
    );
    const [next] = moves();
    if (next === undefined) throw new Error('no move');
    go(next);
    expect([now(), seen('sign')]).toEqual(['last', 'sign']);
  });
  test('the pointer and the keys can do it too', () => {
    open(
      shape(thingId('first'), 0),
      button('greeting', 300, {
        text: [{ text: 'Hello' }],
        styled: { words: sure(StyleId, 'hello') },
        deeds: [
          { does: 'set', style: sure(StyleId, 'hello'), to: 'Down', trigger: { on: 'down' } },
          { does: 'set', style: sure(StyleId, 'hello'), to: 'Up', trigger: { on: 'up' } },
          {
            does: 'set',
            style: sure(StyleId, 'hello'),
            to: 'Key',
            trigger: { on: 'key', key: 'k' },
          },
        ],
      }),
    );
    key('k');
    expect(seen('greeting')).toBe('Key');
    down(50, 310);
    expect(seen('greeting')).toBe('Down');
    up(50, 310);
    expect(seen('greeting')).toBe('Down');
  });
  test('what waits happens once, however the values change in the meantime', async () => {
    open(
      shape(thingId('first'), 0, {
        deeds: [
          { does: 'add', style: sure(StyleId, 'count'), by: 1, trigger: { on: 'wait', time: 20 } },
        ],
      }),
      button('three', 100, {
        deeds: [
          {
            does: 'turn',
            style: sure(StyleId, 'agreed'),
            when: { style: sure(StyleId, 'count'), how: 'is', than: 3 },
          },
        ],
      }),
    );
    expect(all('button[aria-label="three"]')).toHaveLength(0);
    await still();
    expect(all('button[aria-label="three"]')).toHaveLength(1);
    press('three');
    await still();
    expect(all('button[aria-label="three"]')).toHaveLength(1);
  });
  test('what waits for a value begins when that is there', async () => {
    open(
      shape(thingId('first'), 0),
      button('agree', 200, { deeds: [{ does: 'turn', style: sure(StyleId, 'agreed') }] }),
      shape(thingId('last'), 400),
      line('first', 'last', {
        trigger: { on: 'wait', time: 20 },
        when: { style: sure(StyleId, 'agreed'), how: 'is', than: true },
      }),
    );
    await still();
    expect(now()).toBe('first');
    press('agree');
    await still();
    expect(now()).toBe('last');
  });
  test('the drawing itself does not change', () => {
    const first = shape(thingId('first'), 0);
    const text = button('greeting', 100, {
      text: [{ text: 'Hello' }],
      styled: { words: sure(StyleId, 'hello') },
      deeds: [{ does: 'set', style: sure(StyleId, 'hello'), to: 'Hi' }],
    });
    open(first, text);
    one('.meguri-play button').click();
    expect([plain(text.text), worthOf(STYLES, 'hello')]).toEqual(['Hello', 'Hello']);
  });
});
