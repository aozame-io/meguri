/** The same while the screens are tried: what is drawn on the way, and what is left after it. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { Thing } from '../src/model';
import type { Passage } from '../src/passage';
import { createPlayer, type Player, type PlayerOptions } from '../src/play/player';
import { click, hostOf, withPlaces } from './handSamples';
import { thingId } from './ids';
import { all, line, one, pageOf, part, screen, shape } from './playSamples';

setupDom();

/** Stands for the clock of a browser: it is as far as the test says. */
let clock = 0;
let running: EventTarget[] = [];
let restore: (() => void)[] = [];
let player: Player | undefined;
beforeEach(() => {
  [clock, running] = [0, []];
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value() {
      const made = Object.assign(new EventTarget(), {
        finish: () => undefined,
        effect: { getComputedTiming: () => ({ progress: clock }) },
      });
      running.push(made);
      return made;
    },
  });
  restore = [
    withPlaces(),
    () => {
      if (own === undefined) Reflect.deleteProperty(Element.prototype, 'animate');
      else Object.defineProperty(Element.prototype, 'animate', own);
    },
  ];
});
afterEach(() => {
  player?.destroy();
  restore.forEach((back) => {
    back();
  });
  document.body.replaceChildren();
});
const finish = (): void => {
  running.forEach((animation) => {
    animation.dispatchEvent(new Event('finish'));
  });
};
const MORPH: Passage = { as: 'morph', time: 200 };
const open = (more: readonly Thing[] = [], options: Partial<PlayerOptions> = {}): Player => {
  player = createPlayer(hostOf(), {
    page: pageOf(
      shape(thingId('first'), 0),
      part('button', 20, 300),
      shape(thingId('last'), 400),
      { ...part('new', 500, 100), name: 'button' },
      line('button', 'last', { passage: MORPH }),
      ...more,
    ),
    start: thingId('first'),
    ...options,
  });
  return player;
};
const press = (label: string): void => {
  click(`.meguri-play:not([inert]) button[aria-label="${label}"]`);
};
const drawn = (): Element | undefined => all('.meguri-play-morph')[0];
const shades = (): string[] => all('.meguri-play').map(({ style }) => style.opacity);

test('something stands for both screens on the way, and goes at the end', async () => {
  open();
  press('button');
  expect(drawn()?.getAttribute('viewBox')).toBe('0 0 200 400');
  expect(shades()).toEqual(['0', '0']);
  const first = drawn()?.innerHTML;
  clock = 0.5;
  await flush(40);
  expect(drawn()?.innerHTML).not.toBe(first);
  finish();
  expect(drawn()).toBeUndefined();
  expect(shades()).toEqual(['']);
  expect(player?.now()?.id).toBe('last');
});
test('the way back is one too', () => {
  const { back } = open();
  press('button');
  finish();
  back();
  expect(drawn()).toBeDefined();
  finish();
  expect([shades(), player?.now()?.id]).toEqual([[''], 'first']);
});
test('another press on the way ends it', () => {
  const { back } = open();
  press('button');
  back();
  expect(all('.meguri-play-morph')).toHaveLength(1);
  finish();
  expect([shades(), all('.meguri-play-morph').length]).toEqual([[''], 0]);
});
test('a dialog on the last screen fades away beside it', () => {
  open([
    shape(thingId('dialog'), 800, { box: { x: 800, y: 0, width: 100, height: 100 } }),
    { ...part('ask', 20, 200) },
    line('ask', 'dialog', { passage: { as: 'over', time: 0 } }),
    { ...part('yes', 810, 50) },
    line('yes', 'last', { passage: MORPH }),
  ]);
  press('ask');
  press('yes');
  expect(shades()).toEqual(['0', '', '0']);
  finish();
  expect([shades(), player?.now()?.id]).toEqual([[''], 'last']);
});
test('a real screen has no things that move: it fades', () => {
  open([shape(thingId('real'), 1200, screen('Real')), line('first', 'real', { passage: MORPH })], {
    screens: () => document.createElement('p'),
  });
  const move = player?.moves().find(({ to }) => to === 'real');
  if (move !== undefined) player?.go(move);
  expect([drawn(), shades(), running.length]).toEqual([undefined, ['', ''], 2]);
});
test('with no time to move, the next screen is there at once', () => {
  open([{ ...part('fast', 20, 200) }, line('fast', 'last', { passage: { as: 'morph', time: 0 } })]);
  press('fast');
  expect([drawn(), shades()]).toEqual([undefined, ['']]);
  expect(one('.meguri-play').getAttribute('aria-label')).toBe('last');
});
test('when it is over in the middle, nothing is left', () => {
  const { destroy } = open();
  press('button');
  destroy();
  player = undefined;
  expect(document.querySelectorAll('.meguri-play-morph')).toHaveLength(0);
});
