/** What begins a move without a hand on the screen: a key, and time. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import type { Trigger } from '../src/trigger';
import { click, hostOf, key, still, withPlaces } from './handSamples';
import { thingId } from './ids';
import { line, pageOf, part, shape } from './playSamples';

setupDom();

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

const flow = (trigger: Trigger | undefined, more: readonly Thing[] = []): readonly Thing[] => [
  shape(thingId('first'), 0),
  part('button', 20, 300),
  shape(thingId('last'), 400),
  line('button', 'last', { trigger }),
  ...more,
];
function open(things: readonly Thing[], start = thingId('first')): Player {
  player = createPlayer(hostOf(), { page: pageOf(...things), start });
  return player;
}
const now = (): string | undefined => player?.now()?.id;

describe('keys', () => {
  const NEXT = { on: 'key', key: 'ArrowRight' } as const;
  test('one of them goes on, wherever the focus is on the page', () => {
    open(flow(NEXT));
    expect(key('ArrowLeft').defaultPrevented).toBe(false);
    expect(now()).toBe('first');
    expect(key('ArrowRight').defaultPrevented).toBe(true);
    expect(now()).toBe('last');
  });
  test('a letter is the same with the shift lock on', () => {
    open(flow({ on: 'key', key: 'n' }));
    key('N');
    expect(now()).toBe('last');
  });
  test('a shortcut, a key that is held, and one that is typed are none of them', () => {
    open(flow({ on: 'key', key: 'n' }));
    const field = document.createElement('input');
    document.body.append(field);
    key('n', { ctrlKey: true });
    key('n', { metaKey: true });
    key('n', { altKey: true });
    key('n', { repeat: true });
    key('n', {}, field);
    expect(now()).toBe('first');
    key('n');
    expect(now()).toBe('last');
  });
  test('Enter on a button presses that', () => {
    open(flow({ on: 'key', key: 'Enter' }));
    const button = document.createElement('button');
    document.body.append(button);
    key('Enter', {}, button);
    expect(now()).toBe('first');
    key('Enter');
    expect(now()).toBe('last');
  });
  test('what no hand begins is a button beside the screen', () => {
    const { moves } = open(flow(NEXT));
    expect(moves()).toMatchObject([
      { label: 'button', to: 'last', place: undefined, trigger: NEXT },
    ]);
    expect(document.querySelectorAll('.meguri-play button')).toHaveLength(0);
  });
  test('they are gone with the player', () => {
    open(flow(NEXT));
    player?.destroy();
    expect(key('ArrowRight').defaultPrevented).toBe(false);
  });
});

describe('time', () => {
  const wait = (time: number): Trigger => ({ on: 'wait', time });
  test('a screen goes on by itself after a while', async () => {
    open([
      shape(thingId('first'), 0),
      shape(thingId('last'), 400),
      line('first', 'last', { trigger: wait(30) }),
    ]);
    expect(now()).toBe('first');
    await still();
    expect(now()).toBe('last');
  });
  test('it does not when another screen came before that', async () => {
    const { go, moves } = open([
      shape(thingId('first'), 0),
      shape(thingId('last'), 400),
      shape(thingId('other'), 800),
      line('first', 'last', { trigger: wait(40) }),
      line('first', 'other'),
    ]);
    const other = moves().find(({ to }) => to === 'other');
    if (other === undefined) throw new Error('no move');
    go(other);
    await still();
    expect(now()).toBe('other');
  });
  test('it counts from the beginning when the screen comes again', async () => {
    open([
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('last'), 400),
      shape(thingId('other'), 800),
      line('first', 'last', { trigger: wait(400) }),
      line('button', 'other'),
    ]);
    // Both waits together are longer than the time, and each is shorter by far, for a slow machine
    await flush(250);
    click('button[aria-label="button"]');
    player?.back();
    await flush(250);
    expect(now()).toBe('first');
    await flush(250);
    expect(now()).toBe('last');
  });
  test('it leaves the focus where someone works', async () => {
    const field = document.createElement('input');
    document.body.append(field);
    open([
      shape(thingId('first'), 0),
      shape(thingId('last'), 400),
      line('first', 'last', { trigger: wait(20) }),
    ]);
    field.focus();
    await still();
    expect(now()).toBe('last');
    expect(document.activeElement).toBe(field);
  });
  test('a player that is gone does nothing more', async () => {
    let changes = 0;
    player = createPlayer(hostOf(), {
      page: pageOf(
        shape(thingId('first'), 0),
        shape(thingId('last'), 400),
        line('first', 'last', { trigger: wait(20) }),
      ),
      onChange: () => {
        changes += 1;
      },
    });
    player.destroy();
    await still();
    expect(changes).toBe(0);
  });
});
