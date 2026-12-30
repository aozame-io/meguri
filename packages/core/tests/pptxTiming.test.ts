/** Things that come up one after the other in PowerPoint files. */
import { expect, test } from 'bun:test';

import type { XmlElement } from '../src/file/xml';
import { endAt, type Thing } from '../src/model';
import { thingId } from './ids';
import { box, deck, line } from './pptxDeck';
import { called, every, expectSound, opened, slideOf } from './pptxFile';

const idOf = (slide: XmlElement, name: string): string =>
  every(called(slide, name), 'p:cNvPr')[0]?.attrs['id'] ?? '';
/** The effects in their order: what begins each, and the thing it is for. */
const effectsIn = (slide: XmlElement): (string | undefined)[][] =>
  every(slide, 'p:cTn')
    .filter(({ attrs }) => attrs['presetClass'] === 'entr')
    .map((effect) => [
      effect.attrs['nodeType'],
      effect.attrs['presetID'],
      every(effect, 'p:spTgt')[0]?.attrs['spid'],
    ]);
const three = (layer: string): Thing[] => [
  box(thingId('a'), layer, { enters: { turn: 2, as: 'fade' } }),
  box(thingId('b'), layer, { enters: { turn: 1, as: 'once' } }),
  box(thingId('c'), layer, {
    box: { x: 600, y: 50, width: 100, height: 100 },
    enters: { turn: 2, as: 'rise' },
  }),
  box(thingId('d'), layer),
  line(thingId('l'), layer, {
    from: endAt(thingId('a')),
    to: endAt(thingId('c')),
  }),
];

test('each press has its things, with the line between them', async () => {
  const file = await opened(deck(three));
  await expectSound(file);
  const slide = await file.xml('ppt/slides/slide1.xml');
  expect(effectsIn(slide)).toEqual([
    ['clickEffect', '1', idOf(slide, 'b')],
    ['clickEffect', '10', idOf(slide, 'a')],
    ['withEffect', '42', idOf(slide, 'c')],
    ['withEffect', '10', idOf(slide, 'l')],
  ]);
  const presses = every(slide, 'p:cond').filter(({ attrs }) => attrs['delay'] === 'indefinite');
  expect(presses).toHaveLength(2);
});
test('each part of the clock has a number of its own', async () => {
  const slide = await slideOf(deck(three));
  const ids = every(slide, 'p:cTn').map(({ attrs }) => Number(attrs['id']));
  expect(new Set(ids).size).toBe(ids.length);
  expect(Math.min(...ids)).toBe(1);
});
test('a slide on which nothing comes up has no clock', async () => {
  const slide = await slideOf(deck((layer) => [box(thingId('a'), layer)]));
  expect(every(slide, 'p:timing')).toEqual([]);
});
test('a group comes as a whole, and is there at once when only a part of it would come', async () => {
  const group = (layer: string, whole: boolean): Thing[] => [
    box(thingId('g'), layer, {
      shape: 'group',
      ...(whole ? { enters: { turn: 1, as: 'fade' } } : {}),
    }),
    box(thingId('in'), 'g', {
      box: { x: 0, y: 0, width: 50, height: 50 },
      ...(whole ? {} : { enters: { turn: 1, as: 'fade' } }),
    }),
    box(thingId('side'), 'g', { box: { x: 100, y: 0, width: 50, height: 50 } }),
  ];
  const slide = await slideOf(deck((layer) => group(layer, true)));
  expect(effectsIn(slide)).toEqual([['clickEffect', '10', idOf(slide, 'g')]]);
  const part = await slideOf(deck((layer) => group(layer, false)));
  expect(effectsIn(part)).toEqual([]);
});
