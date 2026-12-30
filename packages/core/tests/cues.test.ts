/** What begins a move beside a press: the pointer, over a place and pressed. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import type { Trigger } from '../src/trigger';
import { cancel, click, down, hostOf, move, up, withPlaces } from './handSamples';
import { thingId } from './ids';
import { line, one, pageOf, part, shape } from './playSamples';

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

/** The button is at 20, 300 on the first screen, 80 wide and 30 high. */
const ON = [50, 310] as const;
const OFF = [5, 5] as const;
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

describe('the pointer', () => {
  test('hover: the other screen is there as long as the pointer is over the place', () => {
    const { canGoBack } = open(flow({ on: 'hover' }));
    move(...OFF);
    expect(now()).toBe('first');
    move(...ON);
    expect(now()).toBe('last');
    // Still over where the place was
    move(60, 320);
    expect(now()).toBe('last');
    // The whole screen came: over that it goes on
    move(...OFF);
    expect([now(), canGoBack()]).toEqual(['last', true]);
    move(500, 500);
    expect([now(), canGoBack()]).toEqual(['first', false]);
  });
  test('hover: a menu stays while the pointer is on it, and goes with it', () => {
    open([
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('menu'), 400, { box: { x: 400, y: 0, width: 100, height: 60 } }),
      line('button', 'menu', {
        trigger: { on: 'hover' },
        passage: { as: 'over', side: 'under', time: 0 },
      }),
    ]);
    move(...OFF);
    move(...ON);
    expect(now()).toBe('menu');
    // Under the button, from its left
    expect(one('.meguri-play:last-of-type').style.transform).toBe(
      'translate(20px, 330px) scale(1)',
    );
    move(100, 380);
    expect(now()).toBe('menu');
    move(180, 380);
    expect(now()).toBe('first');
  });
  test('enter: it stays when the pointer goes on, and does not come and go by itself', () => {
    open([
      ...flow({ on: 'enter' }),
      part('back', 420, 300),
      line('back', 'first', { trigger: { on: 'enter' } }),
    ]);
    move(...OFF);
    move(...ON);
    expect(now()).toBe('last');
    // The pointer is on the button of the new screen already: it did not come there
    move(52, 312);
    move(54, 314);
    expect(now()).toBe('last');
    move(...OFF);
    move(...ON);
    expect(now()).toBe('first');
  });
  test('leave: it goes on when the pointer goes away', () => {
    open(flow({ on: 'leave' }));
    move(...OFF);
    move(...ON);
    expect(now()).toBe('first');
    move(...OFF);
    expect(now()).toBe('last');
  });
  test('leave: a smaller shape on the place is still on it', () => {
    open([
      shape(thingId('first'), 0),
      shape(thingId('card'), 10, { box: { x: 10, y: 280, width: 150, height: 100 } }),
      part('button', 20, 300),
      shape(thingId('last'), 400),
      line('card', 'last', { trigger: { on: 'leave' } }),
      line('button', 'last', { id: thingId('other'), trigger: { on: 'up' } }),
    ]);
    move(12, 285);
    move(...ON);
    expect(now()).toBe('first');
    move(...OFF);
    expect(now()).toBe('last');
  });
  test('a finger is over nothing', () => {
    open(flow({ on: 'hover' }));
    move(...OFF, { pointerType: 'touch' });
    move(...ON, { pointerType: 'touch' });
    expect(now()).toBe('first');
    // Its tap is the only way that it has
    click('button[aria-label="button"]', 1, { pointerType: 'touch' });
    expect(now()).toBe('last');
  });
});

describe('pressing', () => {
  test('hold: as long as the button is down, wherever the pointer goes', () => {
    open(flow({ on: 'hold' }));
    down(...ON);
    expect(now()).toBe('last');
    move(...OFF);
    expect(now()).toBe('last');
    up(...OFF);
    expect(now()).toBe('first');
  });
  test('hold: it ends too when the browser takes the finger for itself', () => {
    open(flow({ on: 'hold' }));
    down(...ON, { pointerType: 'touch' });
    expect(now()).toBe('last');
    cancel();
    expect(now()).toBe('first');
  });
  test('down goes on at once, and the click after it does nothing more', () => {
    open([
      ...flow({ on: 'down' }),
      part('next', 420, 300),
      shape(thingId('end'), 800),
      line('next', 'end'),
    ]);
    down(...ON);
    expect(now()).toBe('last');
    up(...ON);
    click('button[aria-label="next"]');
    expect(now()).toBe('last');
    // The next press counts again
    down(...ON);
    up(...ON);
    click('button[aria-label="next"]');
    expect(now()).toBe('end');
  });
  test('up needs that the press began there', () => {
    open(flow({ on: 'up' }));
    down(...OFF);
    up(...ON);
    expect(now()).toBe('first');
    down(...ON);
    expect(now()).toBe('first');
    up(...OFF);
    expect(now()).toBe('first');
    down(...ON);
    up(...ON);
    expect(now()).toBe('last');
  });
  test('only the first button of a mouse presses', () => {
    open(flow({ on: 'down' }));
    down(...ON, { button: 2 });
    expect(now()).toBe('first');
  });
  test('drag: further than a hand shakes, in any direction', () => {
    open(flow({ on: 'drag' }));
    down(...ON);
    move(54, 313);
    expect(now()).toBe('first');
    move(50, 290);
    expect(now()).toBe('last');
    up(50, 290);
    expect(now()).toBe('last');
  });
  test('drag: a finger does not scroll the page there', () => {
    open(flow({ on: 'drag' }));
    expect(one('button[aria-label="button"]').style.touchAction).toBe('none');
    player?.destroy();
    open(flow({ on: 'down' }));
    expect(one('button[aria-label="button"]').style.touchAction).toBe('');
  });
  test('the innermost place goes first, and the whole screen is one too', () => {
    open([
      ...flow({ on: 'down' }),
      shape(thingId('other'), 800),
      line('first', 'other', { trigger: { on: 'down' } }),
    ]);
    down(...ON);
    expect(now()).toBe('last');
    player?.restart();
    up(...ON);
    down(...OFF);
    expect(now()).toBe('other');
  });
  test('a place has more than one: a press and what the pointer does', () => {
    open([
      ...flow(undefined),
      shape(thingId('hint'), 800),
      line('button', 'hint', { trigger: { on: 'hold' } }),
    ]);
    // From the keys, it is the press
    click('button[aria-label="button"]', 0);
    expect(now()).toBe('last');
    player?.back();
    down(...ON);
    expect(now()).toBe('hint');
    up(...ON);
    expect(now()).toBe('first');
  });
  test('the keys can do what the pointer does', () => {
    open(flow({ on: 'drag' }));
    click('button[aria-label="button"]', 1);
    expect(now()).toBe('first');
    click('button[aria-label="button"]', 0);
    expect(now()).toBe('last');
  });
});
