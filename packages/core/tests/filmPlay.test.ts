import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import type { Film } from '../src/film';
import type { Shape, Thing } from '../src/model';
import { createPlayer, type Player, type PlayerOptions } from '../src/play/player';
import type { Deed, FilmAct, Trigger } from '../src/trigger';
import { hostOf, withPlaces } from './handSamples';
/** Videos in shapes while the screens are tried: how they play, what begins with one, and what controls one. */
import { thingId } from './ids';
import { all, line, one, pageOf, part, shape } from './playSamples';

setupDom();
const SRC = 'data:video/webm;base64,ZG90cw==';
const IMAGE = 'data:image/png;base64,ZG90cw==';
const film = (id: string, more: Partial<Film> = {}, form: Partial<Shape> = {}): Shape => ({
  ...part(id, 20, 30),
  shape: 'image',
  text: [],
  image: IMAGE,
  film: { src: SRC, ...more },
  ...form,
});
const withDeeds = (button: Shape, deeds: readonly Deed[]): Shape => ({ ...button, deeds });

describe('while the screens are tried', () => {
  let player: Player | undefined;
  let restore: (() => void)[] = [];
  /** What a browser says when it does not let a video begin. */
  let isRefused = false;
  beforeEach(() => {
    isRefused = false;
    const proto = HTMLVideoElement.prototype;
    const paused = new WeakMap<object, boolean>();
    const set = (video: HTMLVideoElement, is: boolean): void => {
      paused.set(video, is);
      video.dispatchEvent(new Event(is ? 'pause' : 'play'));
    };
    Object.defineProperties(proto, {
      paused: {
        configurable: true,
        get(this: object) {
          return paused.get(this) ?? true;
        },
      },
      play: {
        configurable: true,
        value(this: HTMLVideoElement) {
          if (isRefused) return Promise.reject(new Error('press first'));
          set(this, false);
          return Promise.resolve();
        },
      },
      pause: {
        configurable: true,
        value(this: HTMLVideoElement) {
          set(this, true);
        },
      },
    });
    restore = [
      withPlaces(),
      () => {
        ['paused', 'play', 'pause'].forEach((name) => {
          Reflect.deleteProperty(proto, name);
        });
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
  const open = (things: readonly Thing[], options: Partial<PlayerOptions> = {}): Player => {
    player = createPlayer(hostOf(), {
      page: pageOf(shape(thingId('home'), 0, { container: true, clips: true }), ...things),
      start: thingId('home'),
      ...options,
    });
    return player;
  };
  const order = (): string[] => {
    const { children } = one('.meguri-play');
    return [...children].map(({ localName }) => localName).filter((name) => name !== 'button');
  };
  const video = (): HTMLVideoElement => {
    const found = document.querySelector('video');
    if (found === null) throw new Error('no video');
    return found;
  };

  test('it plays in its place, with what stands before it in front', () => {
    open([part('below', 0, 0), film('film'), part('over', 30, 35)]);
    expect(order()).toEqual(['svg', 'video', 'svg']);
    const [back, front] = all('.meguri-play > svg');
    expect(back?.textContent).toContain('below');
    expect(front?.textContent).toBe('over');
    expect(video()).toMatchObject({ paused: false, muted: true, loop: true });
    expect(video().style).toMatchObject({
      left: '20px',
      top: '30px',
      width: '80px',
      height: '30px',
    });
    expect(video().getAttribute('poster')).toBe(IMAGE);
  });
  test('without one there is one picture, as always', () => {
    open([part('below', 0, 0)]);
    expect(order()).toEqual(['svg']);
  });
  test('a press lets it stand still and go on, and its button says so', () => {
    open([film('film', { waits: true, once: true, sounds: true }, { name: 'Trailer' })]);
    expect(video()).toMatchObject({ paused: true, muted: false, loop: false });
    const button = (): HTMLElement => one('button[aria-label="Trailer"]');
    expect('paused' in button().dataset).toBe(true);
    const first = video();
    button().click();
    expect(video().paused).toBe(false);
    expect('paused' in button().dataset).toBe(false);
    button().click();
    expect(video().paused).toBe(true);
    expect(video()).toBe(first);
  });
  test('one that the browser does not let begin waits for the press', async () => {
    isRefused = true;
    open([film('film', { sounds: true })]);
    await flush();
    expect(video().paused).toBe(true);
    isRefused = false;
    one('button[aria-label="▶"]').click();
    expect(video().paused).toBe(false);
  });
  test('what the frame cuts off of it is not seen', () => {
    open([
      film('film', {}, { parent: thingId('home'), box: { x: 150, y: -10, width: 80, height: 30 } }),
    ]);
    expect(video().style.clipPath).toBe('inset(10px 30px 0px 0px)');
  });
  test('it is as round as the frame in whose corner it lies, and else not cut', () => {
    const round = { ...shape(thingId('card'), 0).look, rounded: true };
    const card = shape(thingId('card'), 0, {
      parent: thingId('home'),
      container: true,
      clips: true,
      look: round,
      params: { absoluteArcSize: 1, arcSize: 40 },
      box: { x: 50, y: 50, width: 80, height: 90 },
    });
    open([
      card,
      film('film', {}, { parent: thingId('card'), box: { x: 0, y: 0, width: 80, height: 30 } }),
    ]);
    expect(video().style.clipPath).toBe('inset(0px 0px 0px 0px round 20px 20px 0px 0px)');
    player?.destroy();
    open([
      card,
      film('film', {}, { parent: thingId('card'), box: { x: 5, y: 5, width: 20, height: 30 } }),
    ]);
    expect(video().style.clipPath).toBe('');
  });
  test('a screen with nothing but a video on it is one to begin with', () => {
    open([film('film', {}, { parent: thingId('home') })], { start: undefined });
    expect(player?.now()?.id).toBe('home');
  });
  test('a hidden one is not there', () => {
    open([film('film', {}, { hidden: true })]);
    expect(document.querySelector('video')).toBeNull();
  });

  /** Lets it come to a time, in seconds, as it does by itself or when somebody skips. */
  const comesTo = (time: number, name = 'timeupdate'): void => {
    Object.defineProperties(video(), {
      currentTime: { configurable: true, writable: true, value: time },
      duration: { configurable: true, value: 10 },
    });
    video().dispatchEvent(new Event(name));
  };
  const leading = (trigger: Trigger): Thing[] => [
    shape(thingId('next'), 400, { container: true, clips: true }),
    line('film', 'next', { trigger }),
  ];
  test('at a time of it the next screen comes, but not when somebody skips that', () => {
    open([film('film'), ...leading({ on: 'moment', time: 3000 })]);
    comesTo(2.9);
    expect(player?.now()?.id).toBe('home');
    comesTo(5, 'seeking');
    comesTo(5.2);
    expect(player?.now()?.id).toBe('home');
    comesTo(1, 'seeking');
    comesTo(3.1);
    expect(player?.now()?.id).toBe('next');
  });
  test('at its end the next screen comes, also with one that begins again', () => {
    open([film('film', { once: true }), ...leading({ on: 'end' })]);
    comesTo(9.9);
    expect(player?.now()?.id).toBe('home');
    comesTo(10, 'ended');
    expect(player?.now()?.id).toBe('next');
    player?.destroy();
    open([film('film'), ...leading({ on: 'end' })]);
    comesTo(4);
    comesTo(0.1, 'seeking');
    expect(player?.now()?.id).toBe('home');
    comesTo(9.8);
    comesTo(0, 'seeking');
    expect(player?.now()?.id).toBe('next');
  });
  const buttons = (...acts: Omit<FilmAct, 'does'>[]): Thing[] =>
    acts.map((act, i) =>
      withDeeds(part(`b${String(i)}`, 0, 100 + i * 30), [{ does: 'film', ...act }]),
    );
  const press = (i: number): void => one(`button[aria-label="b${String(i)}"]`).click();
  test('buttons on the screen control it', () => {
    open([
      film('film'),
      ...buttons({ how: 'playOrPause' }, { how: 'muteOrNot' }, { how: 'unmute' }, { how: 'pause' }),
    ]);
    press(0);
    expect(video().paused).toBe(true);
    press(0);
    expect(video().paused).toBe(false);
    press(1);
    expect(video().muted).toBe(false);
    press(1);
    expect(video().muted).toBe(true);
    press(2);
    press(3);
    expect(video()).toMatchObject({ paused: true, muted: false });
  });
  test('they skip in it, and never beyond its ends', () => {
    open([
      film('film'),
      ...buttons(
        { how: 'to', time: 4000 },
        { how: 'by', time: 5000 },
        { how: 'by', time: -20_000 },
      ),
    ]);
    comesTo(1);
    const times = [0, 1, 1, 2].map((i) => {
      press(i);
      return video().currentTime;
    });
    expect(times).toEqual([4, 9, 10, 0]);
  });
  test('one is meant, or all where that is gone', () => {
    open([
      film('film'),
      film('other', {}, { box: { x: 120, y: 30, width: 40, height: 30 } }),
      ...buttons({ how: 'pause', film: thingId('other') }, { how: 'pause', film: thingId('gone') }),
    ]);
    const paused = (): boolean[] => [...document.querySelectorAll('video')].map((v) => v.paused);
    press(0);
    expect(paused()).toEqual([false, true]);
    press(1);
    expect(paused()).toEqual([true, true]);
  });
});
