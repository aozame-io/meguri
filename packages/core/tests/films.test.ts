/** Videos in shapes: in a file, in the editor, and while the screens are tried and slides are shown. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { filmMarks, isTooLarge } from '../src/editor/films';
import { picturesOf } from '../src/editor/pictures';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { filmWith, MOST_FILM, type Film } from '../src/film';
import { newDiagram, type Diagram, type Shape, type Thing } from '../src/model';
import { createPlayer, type Player, type PlayerOptions } from '../src/play/player';
import { hostOf, withPlaces } from './handSamples';
import { thingId, thingIds } from './ids';
import { all, one, pageOf, part, shape } from './playSamples';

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
const diagramOf = (...things: Thing[]): Diagram => ({
  ...newDiagram(),
  pages: [pageOf(...things)],
});
const filmsIn = ({ pages }: Diagram): (Film | undefined)[] =>
  pages.flatMap(({ things }) =>
    things.flatMap((thing) => (thing.kind === 'shape' ? [thing.film] : [])),
  );

describe('in a file', () => {
  const wanted: Film[] = [
    { src: SRC },
    { src: SRC, waits: true },
    { src: SRC, once: true, sounds: true },
  ];
  const diagram = diagramOf(...wanted.map((entry, i) => film(`film-${String(i)}`, entry)));
  test('both forms keep the video and how it plays, and our own has it once', async () => {
    const own = writeOwn(diagram);
    expect(own.split('data:video/')).toHaveLength(2);
    expect(filmsIn(readOwn(JSON.parse(own)))).toEqual(wanted);
    const again = await readDrawio(writeDrawio(diagram));
    expect(filmsIn(again)).toEqual(wanted);
    expect(again.pages[0]?.things.at(-1)).toMatchObject({ image: IMAGE });
  });
  test('one of another server is left alone, and is not fetched', async () => {
    const text = writeDrawio(diagram).replaceAll(
      'data:video/webm,ZG90cw==',
      'https://a.test/b.mp4',
    );
    const read = await readDrawio(text);
    expect(filmsIn(read)).toEqual([undefined, undefined, undefined]);
    expect(writeDrawio(read)).toContain('https://a.test/b.mp4');
  });
  test('a picture is no video, and a video is no picture', () => {
    const own = writeOwn(diagramOf(film('film')));
    const both = JSON.parse(own) as { pictures: Record<string, string> };
    const turned = (from: string, to: string): unknown => ({
      ...both,
      pictures: Object.fromEntries(
        Object.entries(both.pictures).map(([name, at]) => [name, at === from ? to : at]),
      ),
    });
    expect(() => readOwn(turned(SRC, IMAGE))).toThrow('a video');
    expect(() => readOwn(turned(IMAGE, SRC))).toThrow('a picture');
  });
});

test('only what is switched on is written down', () => {
  expect(filmWith({ src: SRC, once: true }, { waits: true, once: false })).toEqual({
    src: SRC,
    waits: true,
  });
});

describe('in the editor', () => {
  const opened = (...things: Thing[]) => {
    const editor = createEditor(diagramOf(...things), {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    });
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    return { editor, commands, films: () => filmsIn(editor.diagram()) };
  };
  test('the chosen ones get another way to play, or become pictures', () => {
    const { editor, commands, films } = opened(
      film('a'),
      film('b', { once: true }),
      part('c', 0, 0),
    );
    editor.select(thingIds('a', 'b', 'c'));
    commands.playFilm({ waits: true });
    expect(films()).toEqual([
      { src: SRC, waits: true },
      { src: SRC, waits: true, once: true },
      undefined,
    ]);
    editor.select(thingIds('b'));
    commands.playFilm({ once: false });
    expect(films()[1]).toEqual({ src: SRC, waits: true });
    commands.stillFilm();
    expect(films()[1]).toBeUndefined();
    expect(editor.chosen()[0]).toMatchObject({ image: IMAGE });
    editor.undo();
    expect(films()[1]).toEqual({ src: SRC, waits: true });
  });
  test('a video is not cropped, as a picture can be', () => {
    const { editor, commands } = opened(film('a'));
    editor.select(thingIds('a'));
    expect(commands.canCrop()).toBe(false);
    commands.stillFilm();
    expect(commands.canCrop()).toBe(true);
  });
  test('it has a sign, where there is room for one', () => {
    const { editor } = opened(film('a', {}, { box: { x: 0, y: 0, width: 200, height: 100 } }));
    const marks = (scale: number, seen = true) =>
      filmMarks({
        scene: editor.scene(),
        view: { x: 0, y: 0, scale },
        seen: () => seen,
      } as unknown as Parameters<typeof filmMarks>[0]);
    expect(marks(1).map(({ attrs }) => attrs['transform'])).toEqual(['translate(100.0 50.0)']);
    expect([marks(0.2), marks(1, false)]).toEqual([[], []]);
  });
  test('one that is too large does not come in', async () => {
    const large = new File(['dots'], 'a.mp4', { type: 'video/mp4' });
    Object.defineProperty(large, 'size', { value: MOST_FILM + 1 });
    expect(isTooLarge(large)).toBe(true);
    expect(await picturesOf([large], document)).toEqual([]);
    const small = new File(['dots'], 'a.mp4', { type: 'video/mp4' });
    expect(isTooLarge(small)).toBe(false);
    Object.defineProperty(large, 'type', { value: 'image/png' });
    expect(isTooLarge(large)).toBe(false);
  });
});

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
});
