/** Motions while the screens are tried, and while pages are shown to others. */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { PageId, type ThingId, sure } from '../src/brands';
import { newDiagram, type Shape } from '../src/model';
import type { Motion } from '../src/motion';
import { createPlayer, type Player, type PlayerOptions } from '../src/play/player';
import { createPresenter, type Presenter } from '../src/play/presenter';
import { framesByHand, type Frames } from './frames';
import { hostOf, withPlaces } from './handSamples';
import { thingId } from './ids';
import { all, line, one, pageOf, part, shape } from './playSamples';

setupDom();
let frames: Frames;
let restore: (() => void) | undefined;
beforeEach(() => {
  frames = framesByHand();
  restore = withPlaces();
});
let player: Player | undefined;
let presenter: Presenter | undefined;
afterEach(() => {
  player?.destroy();
  presenter?.destroy();
  [player, presenter] = [undefined, undefined];
  calm?.mockRestore();
  restore?.();
  frames.restore();
  document.body.replaceChildren();
});
const inwards: Motion = {
  length: 1000,
  keys: {
    x: [
      { at: 0, to: -200 },
      { at: 1000, to: 0, ease: 'even' },
    ],
  },
};
const screen = (id: string, x: number): Shape =>
  shape(thingId(id), x, { container: true, clips: true });
const button = (id: string, parent: ThingId, more: Partial<Shape> = {}): Shape => ({
  ...part(id, 20, 30),
  parent,
  ...more,
});
/** Where a shape is drawn on the front screen, from the left. */
const xOn = (id: string): number => {
  const drawn = all('.meguri-play').at(-1)?.querySelector(`[data-thing="${id}"]`);
  return Number(/translate\((-?[\d.]+)/u.exec(drawn?.getAttribute('transform') ?? '')?.[1]);
};

/** As for somebody who asked for less motion. */
let calm: { mockRestore: () => void } | undefined;
const becomeCalm = (): void => {
  const how = { matches: true, addEventListener: () => undefined };
  calm = spyOn(globalThis.window, 'matchMedia').mockReturnValue(how as unknown as MediaQueryList);
};

describe('while the screens are tried', () => {
  const open = (things: Shape[], more: Partial<PlayerOptions> = {}): Player => {
    player = createPlayer(hostOf(), {
      page: pageOf(
        screen('home', 0),
        screen('next', 400),
        ...things,
        line('go', 'next', { passage: { as: 'fade', time: 0 } }),
      ),
      ...more,
    });
    return player;
  };
  const go = button('go', thingId('home'), { motion: inwards });
  const place = (): HTMLElement => one('button[aria-label="go"]');

  test('a shape moves, and the place that is pressed goes with it', () => {
    open([go]);
    // It has not come into sight yet
    expect(place().style.visibility).toBe('hidden');
    const first = place();
    frames.go(900);
    expect(place()).toBe(first);
    expect(first.style.visibility).toBe('');
    expect(first.style.translate).toBe('0px 30px');
    expect(first.style.width).toBe('80px');
    frames.go(100);
    expect(first.style.translate).toBe('20px 30px');
    // Then it rests
    expect(frames.waiting()).toBe(0);
  });
  test('each screen begins when it comes, and again when it comes again', () => {
    open([button('go', thingId('home')), button('late', thingId('next'), { motion: inwards })]);
    frames.go(700);
    place().click();
    expect(player?.now()?.id).toBe('next');
    // 200 before its place, which is 20 on a screen that is drawn at 400
    expect(xOn('late')).toBe(220);
    frames.go(500);
    expect(xOn('late')).toBe(320);
    player?.back();
    expect(frames.waiting()).toBe(0);
    place().click();
    expect(xOn('late')).toBe(220);
  });
  test('a drawing without motions asks for no pictures', () => {
    open([button('go', thingId('home'))]);
    expect(frames.waiting()).toBe(0);
  });
  test('one that goes on stops with the player', () => {
    open([{ ...go, motion: { ...inwards, again: 'loop' } }]);
    frames.go(5000);
    expect(frames.waiting()).toBe(1);
    player?.destroy();
    player = undefined;
    expect(frames.waiting()).toBe(0);
  });
  test('whoever asked for less motion sees how it ends', () => {
    becomeCalm();
    open([go]);
    expect(place().style.translate).toBe('20px 30px');
    expect(frames.waiting()).toBe(0);
  });
  test('a screen with nothing but a motion on it is one', () => {
    player = createPlayer(hostOf(), {
      page: pageOf(screen('home', 0), button('a', thingId('home'), { motion: inwards })),
    });
    expect(player.now()?.id).toBe('home');
  });
  test('the screen itself is the paper, and stays', () => {
    player = createPlayer(hostOf(), {
      page: pageOf(
        { ...screen('home', 0), motion: inwards },
        button('a', thingId('home'), { motion: inwards }),
      ),
    });
    expect(one('.meguri-play > svg').getAttribute('viewBox')).toBe('0 0 200 400');
    expect(xOn('home')).toBe(0);
  });
});

test('of a talk only the slides follow each other', () => {
  const at = (id: string, isSlide: boolean) => ({
    ...pageOf(part(`in-${id}`, 0, 0)),
    id: sure(PageId, id),
    ...(isSlide && { slide: { width: 960, height: 540 } }),
  });
  const pages = [at('one', true), at('plan', false), at('two', true)];
  presenter = createPresenter(hostOf(800, 600), { diagram: { ...newDiagram(), pages } });
  expect(presenter.inTurn).toEqual([0, 2]);
  presenter.step(1);
  expect([presenter.at(), presenter.canStep(1)]).toEqual([2, false]);
});

describe('while pages are shown to others', () => {
  const pages = [
    pageOf({ ...part('a', 300, 0), motion: inwards }),
    { ...pageOf(part('b', 0, 0)), id: sure(PageId, 'q') },
    {
      ...pageOf({ ...part('c', 300, 0), motion: { ...inwards, again: 'loop' as const } }),
      id: sure(PageId, 'r'),
    },
  ];
  const open = (): Presenter => {
    presenter = createPresenter(hostOf(800, 600), { diagram: { ...newDiagram(), pages } });
    return presenter;
  };
  const xOf = (id: string): number | undefined =>
    presenter?.stage.editor.scene().placed.get(thingId(id))?.box.x;
  test('each page begins when it is shown', () => {
    const shown = open();
    expect(xOf('a')).toBe(100);
    frames.go(500);
    expect(xOf('a')).toBe(200);
    shown.go(1);
    expect(xOf('b')).toBe(0);
    expect(shown.stage.editor.state().time).toBeUndefined();
    shown.go(2);
    expect(xOf('c')).toBe(100);
    // It begins with the first picture
    frames.go(1210);
    expect(xOf('c')).toBe(140);
    shown.go(0);
    expect(xOf('a')).toBe(100);
    frames.go(3000);
    expect(xOf('a')).toBe(300);
  });
  test('whoever asked for less motion sees how it ends, and what goes on as it is drawn', () => {
    becomeCalm();
    const shown = open();
    expect(xOf('a')).toBe(300);
    shown.go(2);
    expect(xOf('c')).toBe(300);
  });
});
