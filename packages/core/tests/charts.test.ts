/** Charts: the table of their numbers, how they are saved, and dressed by a theme. */
import { describe, expect, test } from 'bun:test';

import { assert, constantFrom, double, property } from 'fast-check';

import {
  chartCells,
  numberIn,
  pastedCells,
  SAMPLE_CHART,
  soundChart,
  withCells,
  withChartColor,
  type Chart,
} from '../src/chart';
import { numberText, rangeOf, ticksOf } from '../src/draw/chartScale';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram } from '../src/model';
import { THEMES } from '../src/theme';
import { chartOn, chartsOf, one, onSlide } from './chartsMade';
import { thingId, thingIds } from './ids';
import { box, deck } from './pptxDeck';

const chartIn = ({ pages }: Diagram): Chart => {
  const found = pages[0]?.things.find(({ id }) => id === 'c');
  if (found?.kind !== 'shape' || found.chart === undefined) throw new Error('no chart');
  return found.chart;
};
describe('the table', () => {
  test('goes there and back', () => {
    expect(chartCells(SAMPLE_CHART)[1]).toEqual(['Q1', '32', '41']);
    expect(withCells(SAMPLE_CHART, chartCells(SAMPLE_CHART))).toEqual(SAMPLE_CHART);
  });
  test('leaves out rows and columns with nothing in them', () => {
    const chart = withCells(SAMPLE_CHART, [
      ['', 'one', '', 'two', ''],
      ['a', '1', ' ', '2'],
      ['', '', '', ''],
      ['b', '', '', 'x'],
      [],
    ]);
    expect(chart.series).toEqual(['one', 'two']);
    expect(chart.rows).toEqual([
      { label: 'a', values: [1, 2] },
      { label: 'b', values: [undefined, undefined] },
    ]);
    expect(withCells(SAMPLE_CHART, []).rows).toEqual([]);
  });
  test('reads numbers as people write them', () => {
    const cells = ['1,234.5', '¥3,000', '12%', '−7', '１２', ' 4 ', '1e3'];
    expect(cells.map(numberIn)).toEqual([1234.5, 3000, 12, -7, 12, 4, 1000]);
    expect(['', ' ', 'x', '1/2', '-', 'Infinity'].map(numberIn)).toEqual(
      Array.from({ length: 6 }, () => undefined),
    );
  });
  test('takes what is pasted, and grows for it', () => {
    const cells = [
      ['', 'a'],
      ['x', '1'],
    ];
    expect(pastedCells(cells, [['7', '8'], ['9']], [1, 1])).toEqual([
      ['', 'a'],
      ['x', '7', '8'],
      ['', '9'],
    ]);
    expect(pastedCells([], [['v']], [1, 2])).toEqual([[], ['', '', 'v']]);
  });
  test('has a place in each row for each series, and no endless numbers', () => {
    const { rows } = soundChart({
      as: 'line',
      series: ['a', 'b'],
      rows: [
        { label: '', values: [Infinity] },
        { label: '', values: [1e300, 2, 3] },
      ],
    });
    expect(rows.map(({ values }) => values)).toEqual([
      [undefined, undefined],
      [1e15, 2],
    ]);
  });
});

describe('the numbers beside it', () => {
  test('are round, and go around all of its own', () => {
    expect(ticksOf([0, 74])).toEqual([0, 20, 40, 60, 80]);
    expect(ticksOf([-12, 1500])).toEqual([-500, 0, 500, 1000, 1500]);
    expect(ticksOf([0, 0.3])).toEqual([0, 0.1, 0.2, 0.3]);
    expect(ticksOf([0, 0])).toEqual([0, 1]);
    expect(numberText(1_234_567.5)).toBe('1,234,567.5');
  });
  test('reach from the least to the most, whatever there is', async () => {
    const ends = double({ min: -1e15, max: 1e15, noNaN: true });
    await assert(
      property(ends, ends, (a, b) => {
        const [low, high] = [Math.min(a, b, 0), Math.max(a, b, 0)];
        const ticks = ticksOf([low, high]);
        const slack = (high - low) * 1e-6 + 1e-12;
        expect(ticks[0]).toBeLessThanOrEqual(low + slack);
        expect(ticks.at(-1)).toBeGreaterThanOrEqual(high - slack);
        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThan(10);
      }),
    );
  });
  test('add up what lies on each other, up and down apart', () => {
    const chart: Chart = {
      as: 'column',
      series: ['a', 'b', 'c'],
      rows: [{ label: '', values: [5, -3, 4] }],
    };
    expect(rangeOf(chart)).toEqual([-3, 5]);
    expect(rangeOf({ ...chart, stacked: true })).toEqual([-3, 9]);
    expect(rangeOf({ ...chart, as: 'line', stacked: true })).toEqual([-3, 5]);
  });
});

describe('saved', () => {
  const chart: Chart = {
    as: 'bar',
    series: ['売上; "A"', 'b=1'],
    rows: [
      { label: 'x&y', values: [1.5, undefined] },
      { label: '', values: [-2, 0] },
    ],
    stacked: true,
    numbers: true,
    colors: ['#112233', '#445566'],
  };
  test.each(['json', 'drawio'] as const)('comes back from %s', async (format) => {
    const again = await readDiagram(writeDiagram({ ...onSlide(chart), format }));
    expect(chartIn(again)).toEqual(chart);
  });
  test('any chart comes back', async () => {
    await assert(
      property(chartsOf, constantFrom('json', 'drawio'), async (any, format) => {
        const again = await readDiagram(writeDiagram({ ...onSlide(any), format }));
        // JSON knows no -0
        expect(JSON.stringify(chartIn(again))).toBe(JSON.stringify(any));
      }),
      { numRuns: 40 },
    );
  });
  test('a damaged one leaves its shape there', async () => {
    const text = writeDiagram({ ...onSlide(chart), format: 'drawio' });
    const broken = text.replace(/meguriChart=[^;]*/u, 'meguriChart=%7B%22as');
    expect(broken).not.toBe(text);
    const { pages } = await readDiagram(broken);
    const shape = pages[0]?.things.find(({ id }) => id === 'c');
    expect(shape).toMatchObject({ kind: 'shape', id: 'c' });
    expect(shape).not.toHaveProperty('chart');
  });
});

describe('edited', () => {
  const names = {
    paper: '',
    ink: '',
    title: '',
    accent1: '',
    accent2: '',
    accent3: '',
    accent4: '',
  };
  const opened = (diagram: Diagram) => {
    const editor = createEditor(diagram, {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    });
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    return { editor, commands };
  };
  test('only while it alone is chosen', () => {
    const { editor, commands } = opened(
      deck((layer) => [chartOn(layer, SAMPLE_CHART), box(thingId('b'), layer)]),
    );
    expect(commands.chart()).toBeUndefined();
    editor.select(thingIds('c', 'b'));
    expect(commands.chart()).toBeUndefined();
    commands.setChart(one('pie', [1]));
    editor.select(thingIds('b'));
    commands.setChart(one('pie', [1]));
    expect(chartIn(editor.diagram())).toEqual(SAMPLE_CHART);
    editor.select(thingIds('c'));
    commands.setChart(one('pie', [1]));
    expect(commands.chart()?.as).toBe('pie');
    editor.undo();
    expect(commands.chart()).toEqual(SAMPLE_CHART);
  });
  test('a new one has numbers to begin with, and the colors of the theme', () => {
    const { editor, commands } = opened(deck(() => []));
    commands.setTheme(THEMES.forest, names);
    commands.add('chart', { x: 400, y: 300 });
    const { colors } = THEMES.forest;
    const chart = commands.chart();
    expect(chart?.rows).toEqual(SAMPLE_CHART.rows);
    expect(chart?.colors?.slice(0, 2)).toEqual([colors.accent1, colors.accent2]);
    expect(editor.selection()).toHaveLength(1);
  });
  test('follows the theme, but keeps a color that was chosen by hand', () => {
    const { editor, commands } = opened(onSlide(withChartColor(SAMPLE_CHART, 1, '#123456')));
    commands.setTheme(THEMES.sea, names);
    expect(chartIn(editor.diagram()).colors?.slice(0, 2)).toEqual([
      THEMES.sea.colors.accent1,
      '#123456',
    ]);
    commands.setTheme(THEMES.dusk, names);
    expect(chartIn(editor.diagram()).colors?.slice(0, 2)).toEqual([
      THEMES.dusk.colors.accent1,
      '#123456',
    ]);
  });
});
