/** Where a line leads beside another screen, and how what lies on a screen stands there. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Shape, Thing } from '../src/model';
import type { Passage } from '../src/passage';
import { createPlayer, type Player } from '../src/play/player';
import { click, hostOf, still, withPlaces } from './handSamples';
import { thingId } from './ids';
import { all, line, one, pageOf, part, shape } from './playSamples';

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
function open(...things: readonly Thing[]): Player {
  player = createPlayer(hostOf(), {
    page: pageOf(...things),
    start: thingId('first'),
  });
  return player;
}
const now = (): string | undefined => player?.now()?.id;
const press = (label: string): void => {
  click(`.meguri-play:not([inert]) button[aria-label="${label}"]`);
};
const dialog = (id: string, x: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), x, { box: { x, y: 0, width: 100, height: 60 }, ...more });
const over = (more: Partial<Passage> = {}): Passage => ({ as: 'over', time: 0, ...more });
const front = (): string | undefined => all('.meguri-play').at(-1)?.style.transform;

describe('what lies on a screen', () => {
  const asked = (passage: Passage): Player =>
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      dialog('ask', 400),
      line('button', 'ask', { passage }),
    );
  test.each([
    [undefined, 50, 170],
    ['top', 50, 0],
    ['bottom', 50, 340],
    ['left', 0, 170],
    ['right', 100, 170],
    ['topLeft', 0, 0],
    ['topRight', 100, 0],
    ['bottomLeft', 0, 340],
    ['bottomRight', 100, 340],
    ['under', 20, 330],
  ] as const)('%s: it stands there', (side, x, y) => {
    asked(over({ side }));
    press('button');
    expect(front()).toBe(`translate(${String(x)}px, ${String(y)}px) scale(1)`);
  });
  test('under what was pressed, it stays on the screen, and stands above where there is no room', () => {
    open(
      shape(thingId('first'), 0),
      part('low', 115, 360),
      dialog('ask', 400),
      line('low', 'ask', { passage: over({ side: 'under' }) }),
    );
    press('low');
    expect(front()).toBe('translate(100px, 300px) scale(1)');
  });
  test('a press beside it takes it away, unless it is to stay', () => {
    asked(over());
    press('button');
    one('.meguri-play-shade').click();
    expect(now()).toBe('first');
    player?.destroy();
    asked(over({ keeps: true }));
    press('button');
    one('.meguri-play-shade').click();
    expect(now()).toBe('ask');
  });
  test('the screen behind it is darker, has a color of its own, or is as it was', () => {
    asked(over());
    press('button');
    expect(one('.meguri-play-shade').style.background).toBe('');
    player?.destroy();
    asked(over({ shade: 'none' }));
    press('button');
    expect(one('.meguri-play-shade').style.background).toBe('transparent');
    player?.destroy();
    asked(over({ shade: '#ff000066' }));
    press('button');
    expect(one('.meguri-play-shade').style.background).toContain('#ff000066');
  });
  test('another one takes its place, and the way back leads to the screen behind both', async () => {
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      dialog('ask', 400, { text: [] }),
      shape(thingId('more'), 420, { box: { x: 420, y: 10, width: 40, height: 20 } }),
      dialog('tell', 800),
      line('button', 'ask', { passage: over({ side: 'top' }) }),
      line('more', 'tell', { passage: { as: 'swap', time: 0 } }),
    );
    press('button');
    press('more');
    await still();
    expect([now(), all('.meguri-play').length, all('.meguri-play-shade').length]).toEqual([
      'tell',
      2,
      1,
    ]);
    // Where the other one was
    expect(front()).toBe('translate(50px, 0px) scale(1)');
    player?.back();
    await still();
    expect([now(), player?.canGoBack()]).toEqual(['first', false]);
  });
  test('without one on top, it is a screen as any other', () => {
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('last'), 400),
      line('button', 'last', { passage: { as: 'swap', time: 0 } }),
    );
    press('button');
    expect([now(), all('.meguri-play').length, player?.canGoBack()]).toEqual(['last', 1, true]);
  });
});

describe('a line to a place on the same screen', () => {
  const long = (passage: Passage | undefined, more: Partial<Shape> = {}): Player =>
    open(
      shape(thingId('first'), 0),
      part('button', 20, 10),
      shape(thingId('page'), 0, {
        box: { x: 0, y: 50, width: 200, height: 300 },
        container: true,
        clips: true,
        scrolls: 'down',
      }),
      shape(thingId('far'), 0, {
        parent: thingId('page'),
        box: { x: 10, y: 900, width: 100, height: 50 },
        ...more,
      }),
      line('button', 'far', { passage }),
    );
  const scrolled = (): unknown[] => {
    const found: unknown[] = [];
    one('.meguri-play-scroll').scrollTo = (to?: unknown) => {
      found.push(to);
    };
    return found;
  };
  test('it scrolls there, and stays on the screen', () => {
    const { canGoBack, moves } = long({ as: 'scroll', time: 300 });
    const found = scrolled();
    expect(moves().map(({ to, label }) => [to, label])).toEqual([['far', 'button']]);
    press('button');
    expect(found).toEqual([{ left: 10, top: 900, behavior: 'smooth' }]);
    expect([now(), canGoBack()]).toEqual(['first', false]);
  });
  test('without a time it is there at once', () => {
    long({ as: 'scroll', time: 0 });
    const found = scrolled();
    press('button');
    expect(found).toEqual([{ left: 10, top: 900, behavior: 'instant' }]);
  });
  test('what stays while the page scrolls is in sight already', () => {
    long({ as: 'scroll', time: 0 }, { stays: true, box: { x: 10, y: 20, width: 50, height: 20 } });
    expect(() => press('button')).not.toThrow();
    expect(now()).toBe('first');
  });
  test('any other line between two things on a screen is only a line', () => {
    expect(long(undefined).moves()).toEqual([]);
    player?.destroy();
    expect(long({ as: 'push', time: 0 }).moves()).toEqual([]);
  });
  test('to another screen it leads as a plain line does', () => {
    const { moves } = open(
      shape(thingId('first'), 0),
      shape(thingId('last'), 400),
      line('first', 'last', { passage: { as: 'scroll', time: 0 } }),
    );
    const [plain] = moves();
    expect([plain?.to, plain?.passage]).toEqual([thingId('last'), undefined]);
  });
});
