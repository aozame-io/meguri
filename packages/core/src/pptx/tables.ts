/** Tables as those of PowerPoint: rows can be added there, and the texts of the cells be written on. */
import { NO_THING } from '../brands';
import type { XmlElement } from '../file/xml';
import { plain, type Shape } from '../model';
import type { Edge, Placed } from '../shapes/place';
import {
  cellAt,
  columnsOf,
  coveredIn,
  gridOf,
  isTable,
  ownSize,
  spanOf,
  titlesOf,
  type Grid,
} from '../shapes/tables';
import { placeAt } from './forms';
import { named } from './leaves';
import { textBody } from './letters';
import { fillOf, lineOf } from './looks';
import { emu, x } from './parts';
import { hasFormulas, letteringOf } from './shapes';
import { linkOf, type Sheet } from './sheet';

const isPlain = ({ look, image, rotation }: Shape): boolean =>
  look.sketch === undefined && image === undefined && rotation === 0 && look.gradient === undefined;
/** The grid of a table that PowerPoint can have too: all rows as long, and no titles beside or above them. */
export function tableIn(sheet: Sheet, { shape, rotation }: Placed): Grid | undefined {
  if (!isTable(shape) || rotation !== 0 || !isPlain(shape) || shape.look.rounded) return undefined;
  const grid = gridOf(sheet.scene.family, shape);
  const titles = titlesOf(grid);
  const columns = columnsOf(grid);
  const hasTitles = titles.left + titles.top + titles.inRow > 0;
  if (hasTitles || columns === 0 || shape.look.shadow) return undefined;
  const isEven = grid.cells.every((row) => row.length === columns && row.every(isPlain));
  const isRead = grid.cells.flat().every(({ text }) => !hasFormulas(sheet, text));
  return isEven && isRead ? grid : undefined;
}

type Sides = Record<'top' | 'right' | 'bottom' | 'left', Edge | undefined>;
/** The lines around a cell. In a drawing each is drawn once, by one of the two cells at it, and here both have it. */
function sidesOf({ scene }: Sheet, grid: Grid, row: number, column: number): Sides {
  const edges = (r: number, c: number) =>
    scene.placed.get(cellAt(grid, r, c)?.id ?? NO_THING)?.edges;
  const own = edges(row, column);
  const cell = cellAt(grid, row, column);
  const span = cell === undefined ? { rows: 1, columns: 1 } : spanOf(cell);
  const [below, beside] = [row + span.rows, column + span.columns];
  // In older files the table draws the edge around all of it
  const { look } = grid.table;
  const outer =
    look.stroke === undefined || grid.table.params['cellLines'] === 1 ? undefined : look;
  return {
    top: own?.top ?? (row === 0 ? outer : edges(row - 1, column)?.bottom),
    left: own?.left ?? (column === 0 ? outer : edges(row, column - 1)?.right),
    bottom: own?.bottom ?? (below >= grid.rows.length ? outer : edges(below, column)?.top),
    right: own?.right ?? (beside >= columnsOf(grid) ? outer : edges(row, beside)?.left),
  };
}
const NO_EDGE: Edge = { stroke: undefined, strokeWidth: 0, dash: [] };

function cellOf(sheet: Sheet, grid: Grid, row: number, column: number): XmlElement {
  const cell = cellAt(grid, row, column);
  const owner = cell && coveredIn(grid).get(cell);
  if (cell === undefined || owner !== undefined)
    return x(
      'a:tc',
      {
        hMerge: owner !== undefined && owner[1] < column ? true : undefined,
        vMerge: owner !== undefined && owner[0] < row ? true : undefined,
      },
      x('a:txBody', {}, x('a:bodyPr'), x('a:lstStyle'), x('a:p')),
      x('a:tcPr'),
    );
  const span = spanOf(cell);
  const { textLook: look, look: own, styled } = sheet.scene.placed.get(cell.id)?.ruled ?? cell;
  const text =
    look.unseen === true ? [] : (sheet.scene.placed.get(cell.id)?.said?.text ?? cell.text);
  const sides = sidesOf(sheet, grid, row, column);
  const painted = { theme: sheet.theme, styled };
  const { inset } = look;
  return x(
    'a:tc',
    {
      gridSpan: span.columns > 1 ? Math.min(span.columns, columnsOf(grid) - column) : undefined,
      rowSpan: span.rows > 1 ? Math.min(span.rows, grid.rows.length - row) : undefined,
    },
    textBody(
      'a:txBody',
      { text: plain(text) === '' ? [] : text, look, inset },
      { ...letteringOf(sheet, cell), link: linkOf(sheet, cell.link) },
    ),
    x(
      'a:tcPr',
      {
        marL: emu(inset.left),
        marR: emu(inset.right),
        marT: emu(inset.top),
        marB: emu(inset.bottom),
        vert: look.sideways ? 'vert270' : undefined,
        anchor: { top: 't', middle: 'ctr', bottom: 'b' }[look.valign],
      },
      lineOf(sides.left ?? NO_EDGE, painted, 'a:lnL'),
      lineOf(sides.right ?? NO_EDGE, painted, 'a:lnR'),
      lineOf(sides.top ?? NO_EDGE, painted, 'a:lnT'),
      lineOf(sides.bottom ?? NO_EDGE, painted, 'a:lnB'),
      fillOf(own, painted, own.fill ?? grid.rows[row]?.look.fill ?? grid.table.look.fill),
    ),
  );
}

export function tableOf(sheet: Sheet, { shape, box }: Placed, grid: Grid): XmlElement {
  const widths = (grid.cells[0] ?? []).map((cell) => ownSize(cell).width);
  return x(
    'p:graphicFrame',
    {},
    named(
      'p:nvGraphicFramePr',
      {
        id: sheet.idOf(shape.id),
        name: shape.name ?? 'Table',
        tells: shape.tooltip,
        link: linkOf(sheet, shape.link),
      },
      x('p:cNvGraphicFramePr', {}, x('a:graphicFrameLocks', { noGrp: true })),
    ),
    placeAt('p:xfrm', box),
    x(
      'a:graphic',
      {},
      x(
        'a:graphicData',
        { uri: 'http://schemas.openxmlformats.org/drawingml/2006/table' },
        x(
          'a:tbl',
          {},
          x('a:tblPr'),
          x('a:tblGrid', {}, ...widths.map((width) => x('a:gridCol', { w: emu(width) }))),
          ...grid.rows.map((row, at) =>
            x(
              'a:tr',
              { h: emu(row.box.height) },
              ...(grid.cells[at] ?? []).map((_, column) => cellOf(sheet, grid, at, column)),
            ),
          ),
        ),
      ),
    ),
  );
}
