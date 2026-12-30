/** What begins a move, how it goes and what shapes do, in both forms of files. */
import { describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { ModeId, StyleId, sure } from '../src/brands';
import { NAMED_EASES, type Ease } from '../src/ease';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Line, Page, Shape, Thing } from '../src/model';
import { PASSAGE_PLACES, type Passage } from '../src/passage';
import {
  HAND_CUES,
  LONGEST_WAIT,
  SHORTEST_WAIT,
  type Check,
  type Deed,
  type Trigger,
  type Worth,
} from '../src/trigger';
import { thingId } from './ids';
import { line, of, pageOf, shape } from './playSamples';

const OWN_EASES: readonly Ease[] = ['curve_0.36_-0.5_0.66_1.5', 'bounce_0.4'];

setupDom();

const FORMS = ['json', 'drawio'] as const;
const again = async (page: Page, form: (typeof FORMS)[number]): Promise<readonly Thing[]> => {
  const read = await readDiagram(writeDiagram({ pages: [page], kept: undefined }, form));
  return read.pages[0]?.things ?? [];
};
const lineIn = (things: readonly Thing[]): Line | undefined =>
  things.find((thing) => thing.kind === 'line');
const shapeIn = (things: readonly Thing[]): Shape | undefined =>
  things.find((thing) => thing.kind === 'shape');
const TRIGGERS: readonly Trigger[] = [
  ...HAND_CUES.map((on): Trigger => ({ on })),
  { on: 'key', key: 'Enter' },
  { on: 'key', key: ' ' },
  { on: 'key', key: ';' },
  { on: 'key', key: '=' },
  { on: 'key', key: ',' },
  { on: 'key', key: 'あ' },
  { on: 'wait', time: 1500 },
  { on: 'moment', time: 2500 },
  { on: 'end' },
];
const WORTHS: readonly Worth[] = ['', 'Hello, you; and = @ ? %', 'あ', 0, -1.5, true, false];
const MORE: Check = { style: sure(StyleId, 'n'), how: 'more', than: 3 };

describe.each(FORMS)('%s', (form) => {
  test('what begins a move', async () => {
    const found = await Promise.all(
      TRIGGERS.map(async (trigger) => {
        const page = pageOf(
          shape(thingId('a'), 0),
          shape(thingId('b'), 400),
          line('a', 'b', { trigger }),
        );
        return lineIn(await again(page, form))?.trigger;
      }),
    );
    expect(found).toEqual([...TRIGGERS]);
  });
  test('what a shape does, one after the other', async () => {
    const deeds: readonly Deed[] = [
      { does: 'back' },
      ...TRIGGERS.map((trigger): Deed => ({ does: 'back', trigger })),
      ...WORTHS.flatMap((to): Deed[] => [
        { does: 'set', style: sure(StyleId, 'a/b c'), to },
        { does: 'back', when: { style: sure(StyleId, 'x?@,'), how: 'isNot', than: to } },
      ]),
      { does: 'add', style: sure(StyleId, 'n'), by: -2.5, trigger: { on: 'down' }, when: MORE },
      { does: 'turn', style: sure(StyleId, 's') },
      { does: 'work', style: sure(StyleId, 'n'), term: '({a%2Fb} + 1.5) * 2 @ ? ; , = "x"' },
      { does: 'back', when: { term: '{n} == 2 and not {if}' } },
      { does: 'back', when: { style: sure(StyleId, 'if'), how: 'is', than: 2 } },
      { does: 'mode', mode: sure(ModeId, 'night') },
      { does: 'mode', mode: undefined },
      { does: 'film', how: 'playOrPause' },
      { does: 'film', how: 'by', time: -10_000, film: thingId('a b') },
    ];
    expect(shapeIn(await again(pageOf(shape(thingId('a'), 0, { deeds })), form))?.deeds).toEqual(
      deeds,
    );
  });
  test('when a line is one to go on', async () => {
    const checks: readonly Check[] = [
      MORE,
      ...WORTHS.map((than): Check => ({ style: sure(StyleId, 'a b'), how: 'is', than })),
    ];
    const found = await Promise.all(
      checks.map(async (when) => {
        const page = pageOf(
          shape(thingId('a'), 0),
          shape(thingId('b'), 400),
          line('a', 'b', { when }),
        );
        return lineIn(await again(page, form))?.when;
      }),
    );
    expect(found).toEqual([...checks]);
  });
  test('a shape that does nothing says nothing', async () => {
    const page = pageOf(shape(thingId('a'), 0, { deeds: [] }));
    expect(writeDiagram({ pages: [page], kept: undefined }, form)).not.toMatch(/deeds/iu);
    expect(shapeIn(await again(page, form))?.deeds).toBeUndefined();
  });
  test('how a screen comes', async () => {
    const passages: readonly Passage[] = [
      ...PASSAGE_PLACES.map((side): Passage => ({ as: 'over', side, time: 250 })),
      ...[...NAMED_EASES, ...OWN_EASES].map((ease): Passage => ({
        as: 'swap',
        side: undefined,
        time: 0,
        ease,
      })),
      { as: 'over', side: undefined, time: 300, shade: 'none', keeps: true },
      { as: 'over', side: 'top', time: 300, shade: '#ff000066' },
      { as: 'scroll', side: undefined, time: 300 },
    ];
    const found = await Promise.all(
      passages.map(async (passage) => {
        const page = pageOf(
          shape(thingId('a'), 0),
          shape(thingId('b'), 400),
          line('a', 'b', { passage }),
        );
        return lineIn(await again(page, form))?.passage;
      }),
    );
    expect(found).toEqual([...passages]);
  });
});

describe('a file that someone else wrote', () => {
  const styled = async (style: string): Promise<Line | undefined> => {
    const read = await readDiagram(
      `<mxfile><diagram id="p" name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" style="${style}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
    );
    return lineIn(read.pages[0]?.things ?? []);
  };
  test.each([
    'meguriTrigger=dance',
    'meguriTrigger=key',
    'meguriTrigger=key %E0%A4%A',
    'meguriTrigger=',
  ])('%s begins nothing: a press does', async (style) => {
    const read = await styled(`${style};`);
    expect([read?.kind, read?.trigger]).toEqual(['line', undefined]);
  });
  test.each([
    ['wait', 800],
    ['wait 0', SHORTEST_WAIT],
    ['wait -5', SHORTEST_WAIT],
    ['wait 900000', LONGEST_WAIT],
    ['wait soon', 800],
  ])('%s has a sound time', async (word, time) => {
    const read = await styled(`meguriTrigger=${word};`);
    expect(read?.trigger).toEqual({ on: 'wait', time });
  });
  test.each([
    'jump',
    'set',
    'set n',
    'set n x5',
    'set n nmany',
    'add n sfive',
    'turn',
    '%E0%A4%A',
    '',
  ])('%s is nothing that a shape does', async (deed) => {
    const read = await readDiagram(
      `<mxfile><diagram id="p" name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" style="meguriDeeds=${deed},back @ dance ? n over n5;" vertex="1" parent="1"><mxGeometry width="10" height="10" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
    );
    // What it does stays, though nobody knows what begins it
    expect(shapeIn(read.pages[0]?.things ?? [])?.deeds).toEqual([{ does: 'back' }]);
  });
  test('a color that is none, and a speed that nobody knows, are left out', async () => {
    const read = await styled('meguriPassage=over 300;meguriShade=url(x);meguriEase=wild;');
    expect(read?.passage).toEqual({ as: 'over', side: undefined, time: 300 });
  });
  test('JSON with something else is refused, with its place', async () => {
    const page = pageOf(
      shape(thingId('a'), 0),
      shape(thingId('b'), 400),
      line('a', 'b', { trigger: { on: 'drag' } }),
    );
    const text = writeDiagram({ pages: [page], kept: undefined }, 'json');
    const broken = text.replace('"drag"', '"dance"');
    expect(broken).not.toBe(text);
    await expect(readDiagram(broken)).rejects.toThrow('trigger');
  });
});

test('a line with a head at both ends begins in the same way from both', () => {
  const trigger = { on: 'drag' } as const;
  const head = { head: 'classic', size: 6, filled: true };
  const { from } = of(
    shape(thingId('a'), 0),
    shape(thingId('b'), 400),
    line('a', 'b', {
      trigger,
      start: head,
      end: head,
      passage: { as: 'push', side: 'left', time: 1 },
    }),
  );
  expect(from(thingId('a'))[0]).toMatchObject({ trigger, passage: { side: 'left' } });
  expect(from(thingId('b'))[0]).toMatchObject({ trigger, passage: { side: 'right' } });
});
