/** Each way to look, one by one: it is the same when the file is read again, and it is gone when it was taken back. */
import { expect, test } from 'bun:test';

import { EFFECTS, EFFECT_KINDS, MIXES } from '../src/effects';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Look, TextLook } from '../src/look';
import { endOn, newPage, type Diagram, type DiagramFormat, type Thing } from '../src/model';
import { SKETCH_FILLS } from '../src/sketch';
import { DIRECTIONS, LETTER_CASES, LONG_TEXTS, UNDERLINES } from '../src/textFlow';

/** Other values than the usual one, for each part of a look. */
type Others<T> = { readonly [Key in keyof T]-?: readonly Exclude<T[Key], undefined>[] };
type Gone<T, Key extends keyof T> = Omit<Others<T>, Key>;
const LOOKS: Gone<Look, 'drawn'> = {
  fill: ['#123456'],
  gradient: ['#abcdef'],
  gradientTo: ['north', 'east', 'west', 'radial'],
  paints: [[{ as: 'color', stops: [{ at: 0, color: '#ff0000' }] }]],
  body: ['#fedcba'],
  stroke: ['#654321'],
  strokeWidth: [0.5, 3],
  dash: [
    [3, 3],
    [8, 4, 1, 4],
  ],
  dashStays: [true],
  border: [{ place: 'inside' }, { cap: 'round' }, { join: 'bevel' }],
  opacity: [0, 0.35],
  fade: [{ fill: 0.5 }, { stroke: 0.25 }, { text: 0 }],
  rounded: [true],
  shadow: [true],
  shade: [{ color: '#ff0000', opacity: 0.5, x: -4, y: 6, blur: 3 }],
  effects: EFFECT_KINDS.map((kind) => [EFFECTS[kind]]),
  mix: MIXES.filter((mix) => mix !== 'normal'),
  sketch: SKETCH_FILLS.map((fill) => ({ fill })),
};
const TEXTS: Gone<
  TextLook,
  'letterForms' | 'axes' | 'fontSource' | 'maxLines' | 'alongAway' | 'alongOther'
> = {
  size: [9.5, 40],
  family: ['Courier New'],
  color: ['#0000ff'],
  bold: [true],
  italic: [true],
  underline: [true],
  strike: [true],
  lineHeight: [1.5],
  letterSpacing: [-1, 2],
  align: ['left', 'right'],
  valign: ['top', 'bottom'],
  wraps: [false],
  sideways: [true],
  unseen: [true],
  back: ['#00ff00'],
  edge: ['#00ffff'],
  beside: [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
  ],
  inset: [{ top: 1, right: 5, bottom: 7, left: 11 }],
  direction: DIRECTIONS,
  justified: [true],
  letterCase: LETTER_CASES,
  underlineAs: UNDERLINES,
  paragraphGap: [6],
  weight: [300],
  firstIndent: [14],
  evened: [true],
  trimmed: [true],
  underlineThick: [2],
  underlineBelow: [3],
  underlineColor: ['#ff00ff'],
  long: LONG_TEXTS,
  along: [0.25],
};
/** A line of a `.drawio` file has none of these: draw.io says others for lines by the same names. */
const OF_SHAPES = new Set(['fill', 'gradient', 'paints', 'body', 'shade', 'effects', 'mix']);
const FORMATS = ['json', 'drawio'] as const satisfies readonly DiagramFormat[];

const page = newPage('One');
const [layer] = page.things;
if (layer === undefined) throw new Error('no layer');
const text = [{ text: 'Shop' }];
const usual: readonly Exclude<Thing, { kind: 'layer' }>[] = [
  { ...newShape('rectangle', layer.id, { x: 0, y: 0, width: 80, height: 40 }), text },
  { ...newLine(layer.id, endOn({ x: 0, y: 0 }), endOn({ x: 90, y: 90 }), 'straight'), text },
];
type Changes = { readonly look?: Partial<Look>; readonly textLook?: Partial<TextLook> };
const changed = (diagram: Diagram, { look, textLook }: Changes, isAll: boolean): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((one) => ({
    ...one,
    things: one.things.map((thing) =>
      thing.kind === 'layer' || (thing.kind === 'line' && !isAll)
        ? thing
        : {
            ...thing,
            look: { ...thing.look, ...look },
            textLook: { ...thing.textLook, ...textLook },
          },
    ),
  })),
});
/** As they looked in another drawing of the same things. */
const asIn = (diagram: Diagram, { pages: [first] }: Diagram): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((one) => ({
    ...one,
    things: one.things.map((thing, i) => {
      const old = first?.things[i];
      return thing.kind === 'layer' || old === undefined || old.kind === 'layer'
        ? thing
        : { ...thing, look: old.look, textLook: old.textLook };
    }),
  })),
});
const again = (diagram: Diagram, format: DiagramFormat): Promise<Diagram> =>
  readDiagram(writeDiagram({ ...diagram, format }));
/** What is not the same in the looks of two drawings. */
const differences = (one: Diagram, other: Diagram): string[] =>
  (one.pages[0]?.things ?? []).flatMap((thing, i) => {
    const second = other.pages[0]?.things[i];
    if (thing.kind === 'layer' || second === undefined || second.kind === 'layer') return [];
    return (['look', 'textLook'] as const).flatMap((part) => {
      const [here, there]: Record<string, unknown>[] = [thing[part], second[part]];
      return Object.keys({ ...here, ...there }).flatMap((name) =>
        Bun.deepEquals(here?.[name], there?.[name])
          ? []
          : [
              `${name} of the ${thing.kind}: ${Bun.inspect(here?.[name])} for ${Bun.inspect(there?.[name])}`,
            ],
      );
    });
  });
const every = (part: keyof Changes, others: object): [name: string, Changes][] =>
  Object.entries(others).flatMap(([name, values]: [string, readonly unknown[]]) =>
    values.map((value): [string, Changes] => [name, { [part]: { [name]: value } }]),
  );
const CASES: [name: string, changes: Changes][] = [
  ...every('look', LOOKS),
  ...every('textLook', TEXTS),
  ['fill', { look: { fill: undefined } }],
  ['stroke', { look: { stroke: undefined } }],
  ['maxLines', { textLook: { long: 'cut', maxLines: 2 } }],
  ['alongAway', { textLook: { along: 0, alongAway: 9 } }],
  ['alongOther', { textLook: { along: 1, alongOther: true } }],
];
const plain: Diagram = { pages: [{ ...page, things: [layer, ...usual] }], kept: undefined };

test.each(FORMATS)('each look is the same again, and goes again: %s', async (format) => {
  const first = await again(plain, format);
  const wrong = await Promise.all(
    CASES.map(async ([name, changes]) => {
      const made = changed(first, changes, format === 'json' || !OF_SHAPES.has(name));
      const read = await again(made, format);
      const back = await again(asIn(read, first), format);
      const what = JSON.stringify(changes);
      const lost = differences(read, made).map((one) => `${what}: ${one}`);
      const left = differences(back, first).map((one) => `${what} taken back: ${one}`);
      return [lost, left].flat();
    }),
  );
  expect(wrong.flat()).toEqual([]);
});
