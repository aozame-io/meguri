/** How the next screen moves in, and what counts in the meantime. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { Shape, Thing } from '../src/model';
import type { Passage } from '../src/passage';
import { createPlayer, type Player } from '../src/play/player';
import { click, down, hostOf, move, up, withPlaces } from './handSamples';
import { thingId } from './ids';
import { all, line, pageOf, part, shape } from './playSamples';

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

describe('the motion', () => {
  type Shown = { frames: PropertyIndexedKeyframes; timing: KeyframeAnimationOptions };
  let shown: Shown[] = [];
  let running: EventTarget[] = [];
  /** No browser is there to move anything: it ends when the test says so. */
  const withAnimations = (): (() => void) => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
    [shown, running] = [[], []];
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      value(frames: PropertyIndexedKeyframes, timing: KeyframeAnimationOptions) {
        shown.push({ frames, timing });
        const made = Object.assign(new EventTarget(), { finish: () => undefined });
        running.push(made);
        return made;
      },
    });
    return () => {
      if (own === undefined) Reflect.deleteProperty(Element.prototype, 'animate');
      else Object.defineProperty(Element.prototype, 'animate', own);
    };
  };
  const finish = (): void => {
    running.forEach((animation) => {
      animation.dispatchEvent(new Event('finish'));
    });
  };
  let end: (() => void) | undefined;
  beforeEach(() => {
    end = withAnimations();
  });
  afterEach(() => {
    end?.();
  });
  const led = (passage: Passage, more: readonly Thing[] = []): Player =>
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('last'), 400),
      line('button', 'last', { passage }),
      ...more,
    );
  test.each([
    [undefined, 'ease-out'],
    ['in', 'ease-in'],
    ['both', 'ease-in-out'],
    ['even', 'linear'],
    ['spring', 'cubic-bezier(0.34, 1.56, 0.64, 1)'],
  ] as const)('the speed goes as the line says: %s', (ease, easing) => {
    led({ as: 'push', time: 200, ease });
    press('button');
    expect(shown.map(({ timing }) => [timing.duration, timing.easing])).toEqual([
      [200, easing],
      [200, easing],
    ]);
  });
  test('one at a corner comes from the side of that', () => {
    led({ as: 'over', time: 200, side: 'bottomLeft' });
    press('button');
    expect(shown[0]?.frames).toEqual({ translate: ['-200px 0px', '0px 0px'] });
  });
  test('one under what was pressed fades in', () => {
    led({ as: 'over', time: 200, side: 'under' });
    press('button');
    expect(shown[0]?.frames).toEqual({ opacity: ['0', '1'] });
  });
  test('nothing begins while a screen is on its way: it passes under the pointer', () => {
    led({ as: 'push', time: 200 }, [
      part('return', 420, 300),
      line('return', 'first', { trigger: { on: 'enter' } }),
    ]);
    move(5, 5);
    press('button');
    move(50, 310);
    down(50, 310);
    up(50, 310);
    expect(now()).toBe('last');
    finish();
    move(5, 5);
    move(50, 310);
    expect(now()).toBe('first');
  });
  test('while one takes the place of another, the screen behind is no darker', async () => {
    open(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      dialog('ask', 400),
      dialog('tell', 800),
      line('button', 'ask', { passage: over({ time: 200 }) }),
      line('ask', 'tell', { passage: { as: 'swap', time: 200 } }),
    );
    press('button');
    finish();
    const [swap] = player?.moves() ?? [];
    if (swap === undefined) throw new Error('no move');
    player?.go(swap);
    expect([all('.meguri-play').length, all('.meguri-play-shade').length]).toEqual([3, 1]);
    finish();
    await flush();
    expect(all('.meguri-play').length).toBe(2);
  });
});
