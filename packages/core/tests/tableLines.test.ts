/** The lines of the cells of a table, and rows and columns of the same size. */
import { describe, expect, test } from 'bun:test';

import { array, assert, property, boolean, constantFrom, nat, tuple } from 'fast-check';

import { guessed } from '../src/draw/text';
import { createCommands, type Commands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { CELL_LINE_KINDS, type CellLines } from '../src/editor/tableLines';
import { stampOf } from '../src/editor/templates';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { newDiagram, type Diagram, type Page } from '../src/model';
import { familyOf } from '../src/shapes/place';
import { edgesOf } from '../src/shapes/tableEdges';
import { gridOf, isTable, type Grid } from '../src/shapes/tables';
import { thingId } from './ids';

const nothing = (): void => undefined;
const gridIn = ({ things }: Page): Grid => {
  const table = things.find(isTable);
  if (table === undefined) throw new Error('no table');
  return gridOf(familyOf(things), table);
};
/** `isOld` for a table that draws its lines itself, as in files from before its cells did. */
function start(isOld = false) {
  let diagram: Diagram = newDiagram();
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: (next) => {
      diagram = next;
    },
    onDraw: nothing,
  });
  const commands: Commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: nothing,
  });
  commands.add(stampOf('table', 'Name'), { x: 300, y: 300 });
  if (isOld)
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        isTable(thing) ? { ...thing, params: { ...thing.params, cellLines: 0 } } : thing,
      ),
    }));
  const grid = (): Grid => gridIn(editor.page());
  const choose = (...cells: readonly (readonly [number, number])[]): void =>
    editor.select(cells.map(([row, column]) => thingId(grid().cells[row]?.[column]?.id ?? '')));
  return { editor, commands, grid, choose, diagram: () => diagram };
}
/** Where lines are drawn between cells and around them, each place once: `h` lies above a cell, `v` on its left. */
function drawn(page: Page): string[] {
  const family = familyOf(page.things);
  const { cells } = gridIn(page);
  const found = cells.flatMap((row, r) =>
    row.flatMap((cell, c) => {
      if (cell.hidden) return [];
      const { top, right, bottom, left } = edgesOf(family, cell) ?? {};
      const [rows, columns] = [cell.params['rowspan'] ?? 1, cell.params['colspan'] ?? 1];
      return [
        ...(top === undefined ? [] : [`h${String(r)}${String(c)}`]),
        ...(left === undefined ? [] : [`v${String(r)}${String(c)}`]),
        ...(bottom === undefined ? [] : [`h${String(r + rows)}${String(c)}`]),
        ...(right === undefined ? [] : [`v${String(r)}${String(c + columns)}`]),
      ];
    }),
  );
  expect(new Set(found).size).toBe(found.length);
  return found.toSorted();
}

const EVERY = [0, 1, 2, 3]
  .flatMap((i) =>
    [0, 1, 2].flatMap((j) => [`h${String(i)}${String(j)}`, `v${String(j)}${String(i)}`]),
  )
  .toSorted();

describe('the lines of cells', () => {
  test.each([false, true])(
    'all of a new table are there, and stay when its cells begin to draw them',
    (isOld) => {
      const { commands, choose, editor } = start(isOld);
      expect(drawn(editor.page()).length).toBeGreaterThan(11);
      choose([1, 1]);
      commands.lineCells('all');
      expect(drawn(editor.page())).toEqual(EVERY);
      expect(gridIn(editor.page()).table.params['cellLines']).toBe(1);
    },
  );
  test.each<[CellLines, string[]]>([
    ['none', ['h00', 'h01', 'h10', 'h11', 'h20', 'h21', 'v00', 'v01', 'v02', 'v10', 'v11', 'v12']],
    ['top', ['h00', 'h01']],
    ['bottom', ['h20', 'h21']],
    ['left', ['v00', 'v10']],
    ['right', ['v02', 'v12']],
  ])('%s takes those of the four chosen cells away', (kind, gone) => {
    const { commands, choose, editor } = start();
    choose([0, 0], [1, 1]);
    commands.lineCells(kind);
    expect(drawn(editor.page())).toEqual(EVERY.filter((one) => !gone.includes(one)));
  });
  test('inner and outer add only theirs', () => {
    const { commands, choose, editor, grid } = start();
    editor.select([grid().table.id]);
    commands.lineCells('none');
    expect(drawn(editor.page())).toEqual([]);
    choose([1, 1], [2, 2]);
    commands.lineCells('inner');
    expect(drawn(editor.page())).toEqual(['h21', 'h22', 'v12', 'v22']);
    commands.lineCells('none');
    commands.lineCells('outer');
    expect(drawn(editor.page())).toEqual(['h11', 'h12', 'h31', 'h32', 'v11', 'v13', 'v21', 'v23']);
  });
  test('a side is told to be on, and pressed again it goes', () => {
    const { commands, choose, editor } = start();
    choose([0, 0], [0, 1]);
    expect(commands.table()?.isLined('bottom')).toBe(true);
    commands.lineCells('bottom');
    expect(commands.table()?.isLined('bottom')).toBe(false);
    expect(commands.table()?.isLined('top')).toBe(true);
    choose([1, 0]);
    expect(commands.table()?.isLined('top')).toBe(false);
    commands.lineCells('top');
    expect(drawn(editor.page())).toContain('h10');
    expect(drawn(editor.page())).not.toContain('h11');
  });
  test('a merged cell has a line where only one of those beside it has none', () => {
    const { commands, choose, editor } = start();
    choose([0, 0], [1, 0]);
    commands.mergeCells();
    choose([0, 1]);
    commands.lineCells('left');
    choose([2, 2]);
    commands.lineCells('none');
    const { cells } = gridIn(editor.page());
    const family = familyOf(editor.page().things);
    const leftOf = (row: number): unknown => {
      const cell = cells[row]?.[1];
      return cell === undefined ? undefined : edgesOf(family, cell)?.left;
    };
    expect(leftOf(0)).toBeUndefined();
    expect(leftOf(1)).toBeDefined();
    choose([0, 0]);
    commands.lineCells('right');
    expect(commands.table()?.isLined('right')).toBe(true);
  });
  test('with the width and the dashes that the table had', () => {
    const { commands, editor, grid, choose } = start(true);
    const { id } = grid().table;
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === id && thing.kind === 'shape'
          ? { ...thing, look: { ...thing.look, stroke: '#cc0000', strokeWidth: 3, dash: [4, 2] } }
          : thing,
      ),
    }));
    choose([1, 1]);
    commands.lineCells('top');
    const cell = grid().cells[1]?.[1];
    const edges = cell === undefined ? undefined : edgesOf(familyOf(editor.page().things), cell);
    expect(edges?.bottom ?? edges?.left).toMatchObject({
      stroke: '#cc0000',
      strokeWidth: 3,
      dash: [4, 2],
    });
  });
  test('are one step to take back', () => {
    const { commands, choose, editor } = start();
    const before = editor.page().things;
    choose([1, 1]);
    commands.lineCells('none');
    editor.undo();
    expect(editor.page().things).toEqual(before);
  });
  test('whatever is chosen, what was asked is seen, nothing else changes, and the file keeps it', async () => {
    const places = tuple(nat(2), nat(2));
    const step = tuple(places, places, constantFrom(...CELL_LINE_KINDS));
    await assert(
      property(array(step, { minLength: 1, maxLength: 6 }), boolean(), async (steps, isOld) => {
        const { commands, choose, editor, diagram } = start(isOld);
        choose([0, 0]);
        commands.lineCells('inner');
        steps.forEach(([from, to, kind]) => {
          const before = new Set(drawn(editor.page()));
          choose(from, to);
          const [top, left] = [Math.min(from[0], to[0]), Math.min(from[1], to[1])];
          const [bottom, right] = [Math.max(from[0], to[0]) + 1, Math.max(from[1], to[1]) + 1];
          const isOff =
            !['all', 'inner', 'outer', 'none'].includes(kind) &&
            commands.table()?.isLined(kind as 'top') === true;
          commands.lineCells(kind);
          const after = new Set(drawn(editor.page()));
          EVERY.forEach((line) => {
            const [r, c] = [Number(line[1]), Number(line[2])];
            const isFlat = line.startsWith('h');
            const isIn = isFlat
              ? r >= top && r <= bottom && c >= left && c < right
              : c >= left && c <= right && r >= top && r < bottom;
            const side = isFlat
              ? r === top
                ? 'top'
                : r === bottom
                  ? 'bottom'
                  : undefined
              : c === left
                ? 'left'
                : c === right
                  ? 'right'
                  : undefined;
            const isMeant =
              isIn &&
              (kind === 'all' ||
                kind === 'none' ||
                kind === (side === undefined ? 'inner' : 'outer') ||
                kind === side);
            expect(after.has(line)).toBe(isMeant ? kind !== 'none' && !isOff : before.has(line));
          });
        });
        const again = await readDrawio(writeDrawio(diagram()));
        expect(again.pages.map(drawn)).toEqual(diagram().pages.map(drawn));
      }),
      { numRuns: 60 },
    );
  });
});

describe('the same size', () => {
  const sized = () => {
    const all = start();
    const { editor, grid } = all;
    const wide = grid().cells[0]?.[0]?.id;
    const high = grid().rows[2]?.id;
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.kind === 'shape' && (thing.id === wide || thing.id === high)
          ? {
              ...thing,
              box: {
                ...thing.box,
                ...(thing.id === wide ? { width: 120 } : { height: 100 }),
              },
            }
          : thing,
      ),
    }));
    return {
      ...all,
      widths: () => grid().cells[0]?.map(({ box }) => box.width),
      heights: () => grid().rows.map(({ box }) => box.height),
    };
  };
  test('for all rows and columns, in the room of the table', () => {
    const { commands, editor, grid, widths, heights } = sized();
    expect([widths(), heights()]).toEqual([
      [120, 60, 60],
      [40, 40, 100],
    ]);
    const { box } = grid().table;
    editor.select([grid().table.id]);
    commands.evenLines('column');
    commands.evenLines('row');
    expect([widths(), heights()]).toEqual([
      [80, 80, 80],
      [60, 60, 60],
    ]);
    expect(grid().table.box).toEqual(box);
  });
  test('only for the chosen ones, and through merged cells', () => {
    const { commands, choose, widths, heights } = sized();
    choose([0, 0], [0, 1]);
    commands.mergeCells();
    choose([1, 0], [1, 1]);
    commands.evenLines('column');
    expect(widths()?.[2]).toBe(60);
    choose([0, 0]);
    commands.splitCells();
    expect(widths()).toEqual([90, 90, 60]);
    choose([1, 0], [2, 0]);
    commands.evenLines('row');
    expect(heights()).toEqual([40, 70, 70]);
  });
});
