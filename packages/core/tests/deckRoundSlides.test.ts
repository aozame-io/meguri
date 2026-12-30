/** Whole slides, tables and charts that come back from a PowerPoint file that was written here. */
import { describe, expect, test } from 'bun:test';

import { NO_THING, StyleId, sure } from '../src/brands';
import { SAMPLE_CHART, type Chart } from '../src/chart';
import { tableWith } from '../src/editor/cellTexts';
import { freshShape } from '../src/editor/newShapes';
import { newSlide, SLIDE_LAYOUTS } from '../src/editor/slides';
import { toPage } from '../src/file/address';
import { newShape } from '../src/file/fresh';
import { endAt, newDiagram, plain, type Diagram, type Page, type Thing } from '../src/model';
import { familyOf } from '../src/shapes/place';
import { gridOf, spanOf } from '../src/shapes/tables';
import { SLIDE_SIZES } from '../src/slide';
import { themeOf } from '../src/theme';
import { again, called, named, pageAgain } from './deckAgain';
import { thingId } from './ids';
import { deck, forest, line } from './pptxDeck';

const NOWHERE = { x: 0, y: 0, width: 1, height: 1 };
test('tables keep their rows, columns and texts', async () => {
  const table = (layer: string): Thing[] =>
    (
      tableWith([
        ['Name', 'Count', 'Price'],
        ['Tea', '3', ''],
      ]) ?? []
    ).map((thing) => (thing.parent === '' ? Object.assign(thing, { parent: layer }) : thing));
  const page = await pageAgain(table);
  const [before] = deck(table).pages;
  const gridIn = (of: Page | undefined) => {
    const found = of?.things.find((thing) => thing.kind === 'shape' && thing.shape === 'table');
    if (of === undefined || found?.kind !== 'shape') throw new Error('no table');
    return gridOf(familyOf(of.things), found);
  };
  const told = (of: Page | undefined) => {
    const grid = gridIn(of);
    return {
      box: grid.table.box,
      cells: grid.cells.map((row) => row.map((cell) => [cell.box, plain(cell.text), spanOf(cell)])),
    };
  };
  expect(told(page)).toEqual(told(before));
});
test.each(['column', 'bar', 'line', 'pie'] as const)('a chart of the kind %s', async (as) => {
  const chart = { ...SAMPLE_CHART, as, numbers: true };
  const page = await pageAgain((layer) => [
    {
      ...freshShape('chart', thingId(layer), { x: 10, y: 20, width: 400, height: 300 }),
      chart,
    },
  ]);
  const back = page.things.find((thing) => thing.kind === 'shape');
  expect(back).toMatchObject({
    box: { x: 10, y: 20, width: 400, height: 300 },
    chart: { as, numbers: true },
  });
  const count = as === 'pie' ? 1 : 2;
  const rowsOf = (of: Chart | undefined) =>
    of?.rows.map(({ label, values }) => ({ label, values: values.slice(0, count) }));
  expect(rowsOf(back?.kind === 'shape' ? back.chart : undefined)).toEqual(rowsOf(chart));
});

describe('slides', () => {
  test('keep their order, size, paper and notes', async () => {
    const page = (name: string, more: Partial<Page>): Page => ({
      ...newSlide(name, SLIDE_SIZES.standard, 'blank'),
      ...more,
    });
    const { pages } = await again({
      ...newDiagram(),
      pages: [page('A', { background: '#102030', notes: 'Say hello\nand wait' }), page('B', {})],
    });
    expect(pages.map(({ slide }) => slide)).toEqual([SLIDE_SIZES.standard, SLIDE_SIZES.standard]);
    expect(pages[0]).toMatchObject({ background: '#102030', notes: 'Say hello\nand wait' });
    expect(pages[1]?.notes ?? '').toBe('');
  });
  test.each(SLIDE_LAYOUTS)('the places of the layout %s are places again', async (layout) => {
    const slide = newSlide('One', SLIDE_SIZES.wide, layout);
    const { pages } = await again({ ...newDiagram(), pages: [slide] });
    const slots = ({ things }: Page) =>
      things.flatMap((thing) => (thing.kind === 'shape' && thing.slot ? [thing.slot] : []));
    expect(slots(pages[0] ?? slide)).toEqual(slots(slide));
  });
  test('keep the theme, and the shapes that go by it', async () => {
    const styled = { fill: sure(StyleId, 'theme-accent2') };
    const color = themeOf(forest)?.colors.accent2;
    const before = deck((layer) => [
      called('it', layer, {
        styled,
        look: { ...newShape('rectangle', NO_THING, NOWHERE).look, fill: color },
      }),
    ]);
    const after = await again({ ...before, styles: forest });
    expect(themeOf(after.styles)).toEqual(themeOf(forest));
    const [page] = after.pages;
    expect(page && named(page, 'it', 'shape')).toMatchObject({ styled, look: { fill: color } });
  });
  test('keep the order in which things come', async () => {
    const page = await pageAgain((layer) => [
      called('a', layer, { enters: { turn: 2, as: 'rise' } }),
      called('b', layer, { enters: { turn: 1, as: 'once' } }),
      called('c', layer, { enters: { turn: 2, as: 'fade' } }),
      called('d', layer),
    ]);
    expect(['a', 'b', 'c', 'd'].map((name) => named(page, name, 'shape').enters)).toEqual([
      { turn: 2, as: 'rise' },
      { turn: 1, as: 'once' },
      { turn: 2, as: 'fade' },
      undefined,
    ]);
  });
  test('links to another slide lead to that slide', async () => {
    const [one, two] = ['A', 'B'].map((name) => newSlide(name, SLIDE_SIZES.wide, 'blank'));
    if (one === undefined || two === undefined) throw new Error('no slides');
    const layer = one.things[0]?.id ?? '';
    const linked = called('it', layer, { link: toPage(two.id) });
    const { pages } = await again({
      ...newDiagram(),
      pages: [{ ...one, things: [...one.things, linked] }, two],
    });
    expect(pages[0] && named(pages[0], 'it', 'shape').link).toBe(
      `data:page/id,${pages[1]?.id ?? ''}`,
    );
  });
});

test('written and opened again a second time nothing changes any more', async () => {
  const first = await again({
    ...deck((layer) => [
      called('a', layer, { text: [{ text: 'Hello' }], rotation: 15 }),
      called('b', layer, { shape: 'hexagon', box: { x: 400, y: 300, width: 90, height: 80 } }),
      line(thingId('l'), layer, {
        from: endAt(thingId('a')),
        to: endAt(thingId('b')),
      }),
    ]),
    styles: forest,
  });
  const second = await again(first);
  const told = ({ pages }: Diagram) =>
    pages.flatMap(({ things }) =>
      things.map((thing) =>
        thing.kind === 'shape'
          ? [thing.name, thing.shape, thing.box, thing.rotation, thing.look, thing.text]
          : [thing.name, thing.kind],
      ),
    );
  expect(told(second)).toEqual(told(first));
});
