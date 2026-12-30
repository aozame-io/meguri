/** What shapes do by themselves while the screens are tried, and their links. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Shape, Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import { click, down, hostOf, key, move, still, up, withPlaces } from './handSamples';
import { thingId } from './ids';
import { all, line, one, pageOf, part, screen, shape } from './playSamples';

setupDom();

let player: Player | undefined;
let restore: (() => void) | undefined;
let visited: string[] = [];
beforeEach(() => {
  restore = withPlaces();
  visited = [];
});
afterEach(() => {
  player?.destroy();
  restore?.();
  document.body.replaceChildren();
});
function open(...things: readonly Thing[]): Player {
  player = createPlayer(hostOf(), {
    page: pageOf(...things),
    start: thingId('first'),
    visit(address) {
      visited.push(address);
    },
  });
  return player;
}
const now = (): string | undefined => player?.now()?.id;
const press = (label: string): void => {
  click(`.meguri-play:not([inert]) button[aria-label="${label}"]`);
};

describe('what a shape does by itself', () => {
  const flow = (more: Partial<Shape>, whole: Partial<Shape> = {}): Player =>
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('last'), 400, whole),
      { ...part('return', 420, 300), ...more },
      line('button', 'last'),
    );
  test('it goes back', () => {
    flow({ deeds: [{ does: 'back' }] });
    press('button');
    press('return');
    expect([now(), player?.canGoBack()]).toEqual(['first', false]);
  });
  test('on the first screen there is nothing to go back to', () => {
    open(shape(thingId('first'), 0), {
      ...part('return', 20, 300),
      deeds: [{ does: 'back' }],
    });
    // A page with nothing else is no prototype by itself, but one that was asked for
    if (now() !== undefined) press('return');
    expect(player?.canGoBack()).toBe(false);
  });
  test('it goes back with a key, by a drag, or after a while', async () => {
    flow({ deeds: [{ does: 'back', trigger: { on: 'key', key: 'Escape' } }] });
    press('button');
    key('Escape');
    expect(now()).toBe('first');
    player?.destroy();
    flow({ deeds: [{ does: 'back', trigger: { on: 'drag' } }] });
    press('button');
    down(50, 310);
    move(50, 340);
    up(50, 340);
    expect(now()).toBe('first');
    player?.destroy();
    flow({}, { deeds: [{ does: 'back', trigger: { on: 'wait', time: 20 } }] });
    press('button');
    expect(now()).toBe('last');
    await still();
    expect(now()).toBe('first');
  });
  test('the whole screen can do it: a press anywhere goes back', () => {
    flow({}, { deeds: [{ does: 'back' }] });
    press('button');
    one('.meguri-play').click();
    expect(now()).toBe('first');
  });
  test('a button without a text has a sign for a name', () => {
    flow({ text: [], deeds: [{ does: 'back' }] });
    press('button');
    expect(one('.meguri-play button').getAttribute('aria-label')).toBe('←');
  });
});

describe('links', () => {
  const linked = (link: string, more: readonly Thing[] = []): Player =>
    open(
      shape(thingId('first'), 0),
      { ...part('site', 20, 300), link },
      part('button', 20, 200),
      shape(thingId('last'), 400),
      line('button', 'last'),
      ...more,
    );
  test('a press opens it beside the page', () => {
    linked('https://example.com/tea');
    press('site');
    expect([visited, now()]).toEqual([['https://example.com/tea'], 'first']);
  });
  test('what may not be opened is no button', () => {
    linked('ftp://example.com/');
    expect(all('.meguri-play button[aria-label="site"]')).toHaveLength(0);
  });
  test('a line goes before the link', () => {
    linked('https://example.com/', [line('site', 'last')]);
    press('site');
    expect([visited, now()]).toEqual([[], 'last']);
  });
});

test('a real screen keeps its places: a shape without a text that the pointer does something to is not drawn', () => {
  player = createPlayer(hostOf(), {
    page: pageOf(
      shape(thingId('first'), 0, screen('first')),
      { ...part('place', 20, 300), text: [] },
      shape(thingId('last'), 400, screen('last')),
      line('place', 'last', { trigger: { on: 'hold' } }),
    ),
    screens: () => document.createElement('p'),
  });
  expect(all('.meguri-play svg [data-thing]')).toHaveLength(0);
  expect(all('.meguri-play button')).toHaveLength(1);
});
