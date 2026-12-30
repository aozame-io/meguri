/** Lines and links in PowerPoint files: connectors stay tied, and go the way that they went. */
import { describe, expect, test } from 'bun:test';

import { assert, property, boolean, integer } from 'fast-check';

import { newSlide } from '../src/editor/slides';
import { readDiagram } from '../src/file/open';
import { endAt, endOn, newDiagram, type Line, type Shape, type Thing } from '../src/model';
import { SLIDE_SIZES } from '../src/slide';
import { thingId } from './ids';
import { box, deck, line, wayOf } from './pptxDeck';
import { called, every, expectSound, linesIn, only, opened, slideOf } from './pptxFile';
import { cells, fileOf, vertex } from './samples';

describe('lines', () => {
  const pair = (layer: string, more: Partial<Line>, second: Partial<Shape> = {}): Thing[] => [
    line(thingId('l'), layer, {
      from: endAt(thingId('a')),
      to: endAt(thingId('b')),
      route: 'straight',
      ...more,
    }),
    box(thingId('a'), layer, { box: { x: 0, y: 0, width: 100, height: 50 } }),
    box(thingId('b'), layer, { box: { x: 300, y: 0, width: 100, height: 50 }, ...second }),
  ];
  test('are tied to their shapes, and move with them', async () => {
    const slide = await slideOf(deck((layer) => pair(layer, {})));
    const own = called(slide, 'l');
    expect(own.name).toBe('p:cxnSp');
    const id = (name: string) => every(called(slide, name), 'p:cNvPr')[0]?.attrs['id'];
    expect(only(own, 'a:stCxn').attrs).toEqual({ id: id('a') ?? '', idx: '3' });
    expect(only(own, 'a:endCxn').attrs).toEqual({ id: id('b') ?? '', idx: '1' });
  });
  test('an ellipse counts its places in another way', async () => {
    const slide = await slideOf(deck((layer) => pair(layer, {}, { shape: 'ellipse' })));
    expect(only(slide, 'a:endCxn').attrs['idx']).toBe('2');
  });
  test.each([
    ['one corner', 'bentConnector2', 'across'],
    ['one corner', 'bentConnector2', 'down'],
    ['two corners', 'bentConnector3', 'across'],
    ['two corners', 'bentConnector3', 'down'],
  ] as const)('%s, %s: goes the same way in PowerPoint, begun %s', async (_, form, leans) => {
    const far = integer({ min: 40, max: 500 });
    await assert(
      property(far, far, boolean(), boolean(), async (dx, dy, isLeft, isUp) => {
        const from = { x: 600, y: 600 };
        const to = { x: 600 + (isLeft ? -dx : dx), y: 600 + (isUp ? -dy : dy) };
        const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
        const corners =
          leans === 'across'
            ? [
                { x: middle.x, y: from.y },
                { x: middle.x, y: to.y },
              ]
            : [
                { x: from.x, y: middle.y },
                { x: to.x, y: middle.y },
              ];
        const corner = leans === 'across' ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
        const via = form === 'bentConnector2' ? [corner] : corners;
        const slide = await slideOf(
          deck((layer) => [
            line(thingId('l'), layer, {
              from: endOn(from),
              to: endOn(to),
              route: 'straight',
              via,
            }),
          ]),
        );
        const own = called(slide, 'l');
        expect(only(own, 'a:prstGeom').attrs['prst']).toBe(form);
        const way = wayOf(own);
        const wanted = [from, ...via, to];
        expect(way).toHaveLength(wanted.length);
        wanted.forEach((point, i) => {
          expect(way[i]?.x).toBeCloseTo(point.x, 1);
          expect(way[i]?.y).toBeCloseTo(point.y, 1);
        });
      }),
      { numRuns: 25 },
    );
  });
  test('have their signs, and their text beside them', async () => {
    const slide = await slideOf(
      deck((layer) =>
        pair(layer, {
          text: [{ text: 'goes' }],
          start: { head: 'oval', size: 6, filled: true },
          end: { head: 'block', size: 6, filled: true },
        }),
      ),
    );
    const own = called(slide, 'l');
    expect(only(own, 'a:headEnd').attrs['type']).toBe('oval');
    expect(only(own, 'a:tailEnd').attrs['type']).toBe('triangle');
    expect(linesIn(called(slide, 'goes'))).toEqual(['goes']);
  });
  test('a sign that PowerPoint does not know is drawn', async () => {
    const slide = await slideOf(
      deck((layer) => pair(layer, { end: { head: 'ERmany', size: 10, filled: true } })),
    );
    expect(every(called(slide, 'l'), 'a:custGeom').length).toBeGreaterThan(1);
  });
  test('a curve is a path', async () => {
    const slide = await slideOf(
      deck((layer) => pair(layer, { curved: true, via: [{ x: 200, y: 200 }] })),
    );
    expect(every(called(slide, 'l'), 'a:cubicBezTo').length).toBeGreaterThan(0);
  });
});

test('a table is one, with its merged cells and all its lines', async () => {
  const cell = (id: string, row: string, x: number, more = ''): string =>
    `<mxCell id="${id}" value="${id}" style="shape=partialRectangle;fillColor=#eeeeee;${more}" vertex="1" parent="${row}"><mxGeometry x="${String(x)}" width="80" height="30" as="geometry"/></mxCell>`;
  const row = (id: string, y: number): string =>
    `<mxCell id="${id}" style="shape=tableRow;horizontal=0;startSize=0;" vertex="1" parent="t"><mxGeometry y="${String(y)}" width="160" height="30" as="geometry"/></mxCell>`;
  const diagram = await readDiagram(
    fileOf(
      cells(
        [
          vertex('t', '', 'shape=table;startSize=0;', 'x="0" y="0" width="160" height="60"'),
          row('r1', 0),
          cell('a', 'r1', 0, 'colspan=2;'),
          cell('b', 'r1', 80),
          row('r2', 30),
          cell('c', 'r2', 0),
          cell('d', 'r2', 80),
        ].join(''),
      ),
    ),
  );
  const slide = await slideOf(diagram);
  const table = only(slide, 'a:tbl');
  expect(every(table, 'a:gridCol')).toHaveLength(2);
  const [first, covered, third] = every(table, 'a:tc');
  expect(first?.attrs['gridSpan']).toBe('2');
  expect(covered?.attrs['hMerge']).toBe('1');
  expect(linesIn(third ?? table)).toEqual(['c']);
  // Both cells at a line have it, as each may be the one that is asked
  const sides = ['a:lnL', 'a:lnR', 'a:lnT', 'a:lnB'];
  const isInked = sides.map((side) => every(only(third ?? table, side), 'a:srgbClr').length);
  expect(isInked).toEqual([1, 1, 1, 1]);
});

describe('links', () => {
  test('to an address, and to another slide', async () => {
    const pages = [
      newSlide('One', SLIDE_SIZES.wide, 'blank'),
      newSlide('Two', SLIDE_SIZES.wide, 'blank'),
    ];
    const [first, second] = pages;
    if (first === undefined || second === undefined) throw new Error('no pages');
    const layer = first.things[0]?.id ?? '';
    const things = [
      ...first.things,
      box(thingId('out'), layer, { link: 'https://example.com/a?b=1&c=2' }),
      box(thingId('on'), layer, { link: `data:page/id,${second.id}` }),
      box(thingId('bad'), layer, { link: ['javascript', 'alert(1)'].join(':') }),
      box(thingId('gone'), layer, { link: 'data:page/id,nowhere' }),
    ];
    const file = await opened({ ...newDiagram(), pages: [{ ...first, things }, second] });
    await expectSound(file);
    const slide = await file.xml('ppt/slides/slide1.xml');
    const relations = await file.relations('ppt/slides/slide1.xml');
    const linkOn = (name: string) => every(called(slide, name), 'a:hlinkClick')[0]?.attrs;
    expect(relations.get(linkOn('out')?.['r:id'] ?? '')).toMatchObject({
      target: 'https://example.com/a?b=1&c=2',
      mode: 'External',
    });
    expect(linkOn('on')?.['action']).toBe('ppaction://hlinksldjump');
    expect(relations.get(linkOn('on')?.['r:id'] ?? '')?.target).toBe('slide2.xml');
    expect(linkOn('bad')).toBeUndefined();
    expect(linkOn('gone')).toBeUndefined();
  });
});
