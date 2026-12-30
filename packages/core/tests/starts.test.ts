/** Which screen the reader begins with, and how large the screens are seen. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Thing } from '../src/model';
import { isWholeScreen, startsOn } from '../src/play/moves';
import { createPlayer, type Player } from '../src/play/player';
import { hostOf } from './handSamples';
import { thingId, thingIds } from './ids';
import { line, of, one, pageOf, part, shape } from './playSamples';

setupDom();
let player: Player | undefined;
afterEach(() => {
  player?.destroy();
  document.body.replaceChildren();
});

const START = { starts: true } as const;
const THINGS: readonly Thing[] = [
  shape(thingId('first'), 0),
  part('button', 20, 300),
  shape(thingId('second'), 400, START),
  shape(thingId('third'), 800, { ...START, name: 'Sign in' }),
  line('button', 'second'),
  line('second', 'third'),
];
const sceneWith = (things: readonly Thing[]) =>
  sceneOf(pageOf(...things), { measure: guessed, live: false });

describe('where to begin', () => {
  test('is the first screen that is made for it, though a line leads there', () => {
    expect(of(...THINGS).start()).toBe(thingId('second'));
  });
  test('is the chosen one before that', () => {
    expect(of(...THINGS).start(thingId('button'))).toBe(thingId('first'));
  });
  test('is as before where none is made for it', () => {
    const things = [
      shape(thingId('second'), 400),
      shape(thingId('first'), 0),
      part('button', 20, 300),
      line('button', 'second'),
    ];
    expect(of(...things).start()).toBe(thingId('first'));
  });
  test('the list has their names, in the order of the drawing', () => {
    const scene = sceneWith([...THINGS, { ...part('no', 20, 100), ...START }]);
    expect(startsOn(scene)).toEqual([
      { id: thingId('second'), name: 'second' },
      { id: thingId('third'), name: 'Sign in' },
    ]);
  });
  test('only a screen can be one', () => {
    const scene = sceneWith([
      shape(thingId('phone'), 0, { container: true }),
      { ...part('on', 20, 300), parent: thingId('phone') },
    ]);
    expect(['phone', 'on'].map((id) => isWholeScreen(scene, thingId(id)))).toEqual([true, false]);
  });
  test.each(['json', 'drawio'] as const)('it is kept in a file (%s)', async (form) => {
    const page = pageOf(...THINGS);
    const read = await readDiagram(writeDiagram({ pages: [page], kept: undefined }, form));
    const starting = read.pages[0]?.things.filter(
      (thing) => thing.kind === 'shape' && thing.starts === true,
    );
    expect(starting?.map(({ id }) => id)).toEqual(thingIds('second', 'third'));
  });
});

describe('the size of a screen', () => {
  const sizeOn = (width: number, height: number, isFilling?: boolean): string => {
    player = createPlayer(hostOf(width, height), {
      page: pageOf(...THINGS),
      start: thingId('first'),
      ...(isFilling === undefined ? {} : { fills: () => isFilling }),
    });
    return one('.meguri-play').style.transform;
  };
  test('one that is drawn small is seen larger, to be read and pressed', () => {
    expect(sizeOn(800, 800)).toBe('translate(260px, 120px) scale(1.4)');
  });
  test('is no larger than it is drawn, where it is as high as a phone', () => {
    const page = pageOf(
      shape(thingId('phone'), 0, { box: { x: 0, y: 0, width: 300, height: 600 } }),
    );
    player = createPlayer(hostOf(800, 800), { page, start: thingId('phone') });
    expect(one('.meguri-play').style.transform).toBe('translate(250px, 100px) scale(1)');
  });
  test('unless it is to fill the host, as far as all of it is seen', () => {
    expect(sizeOn(800, 800, true)).toBe('translate(200px, 0px) scale(2)');
  });
  test('it gets smaller either way', () => {
    expect(sizeOn(100, 400, true)).toBe('translate(0px, 100px) scale(0.5)');
  });
});
