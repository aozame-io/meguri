/** A page that is a table, drawn as one: for those who only look at it, where nothing can be written into. */
import { sure, ThingId } from '../brands';
import { tableOf } from '../editor/templates';
import { richOf, type Diagram, type Page, type Shape, type Thing } from '../model';
import { widthOf } from './cells';
import { inkOn, lookAt, seenIn } from './looks';
import { worthsOf } from './worth';

/** A picture of more would take long to appear. The whole table is in the drawing. */
const MOST = { rows: 200, columns: 26 };
const HEIGHT = 28;
const HEAD = '#f1f3f5';

/** About how wide a text is: letters of Japanese and Chinese are twice as wide as others. */
const roomOf = (text: string): number =>
  20 + 8 * text.length + 5 * (text.match(/[\u1100-\uFFFF]/gu)?.length ?? 0);
const upTo = (count: number): number[] => Array.from({ length: count }, (_, at) => at);

/** The things have the names of their places, so that they are the same ones each time. */
function drawnOn(cells: NonNullable<Page['cells']>): readonly Thing[] {
  const worths = worthsOf(cells);
  const rows = Math.min(cells.rows.length, MOST.rows);
  const columns = Math.min(widthOf(cells), MOST.columns);
  if (rows === 0 || columns === 0) return [];
  const wide = upTo(columns).map((column) => {
    const needed = upTo(rows).map((row) => roomOf(seenIn(cells, worths, row, column)));
    return cells.widths?.[String(column)] ?? Math.min(320, Math.max(60, ...needed));
  });
  const starts = wide.map((_, at) => wide.slice(0, at).reduce((sum, one) => sum + one, 0));
  const width = wide.reduce((sum, one) => sum + one, 0);
  const things = tableOf('', {
    rows,
    columns,
    cell: { width: 60, height: HEIGHT },
    head: 0,
    says: (row, column) => seenIn(cells, worths, row, column),
  });
  // First the table, and then each row before its cells
  const placeOf = (at: number) => ({
    row: Math.floor((at - 1) / (columns + 1)),
    column: ((at - 1) % (columns + 1)) - 1,
  });
  const names = new Map(
    things.map(({ id }, at) => {
      const { row, column } = placeOf(at);
      const cell = column < 0 ? '' : `-${String(column + 1)}`;
      return [id, sure(ThingId, at === 0 ? 'cells' : `row-${String(row + 1)}${cell}`)];
    }),
  );
  const placed = (thing: Thing, at: number): Thing => {
    if (thing.kind !== 'shape') return thing;
    const { row, column } = placeOf(at);
    const parent = thing.parent && (names.get(thing.parent) ?? thing.parent);
    const named: Shape = { ...thing, id: names.get(thing.id) ?? thing.id, parent };
    if (at === 0 || column < 0) return { ...named, box: { ...thing.box, width } };
    const isHead = row === 0 && cells.headless !== true;
    const isNumber = !isHead && typeof worths.at(row, column) === 'number';
    const own = lookAt(cells, row, column)?.fill;
    const fill = own ?? (isHead ? HEAD : undefined);
    const ink = own === undefined ? undefined : inkOn(own);
    return {
      ...named,
      box: { ...thing.box, x: starts[column] ?? 0, width: wide[column] ?? 60 },
      look: fill === undefined ? thing.look : { ...thing.look, fill },
      textLook: {
        ...thing.textLook,
        bold: isHead,
        align: isNumber ? 'right' : 'left',
        ...(ink !== undefined && { color: ink }),
      },
    };
  };
  return things.map(placed);
}

const hasCells = ({ cells }: Page): boolean => cells !== undefined;
/** The drawing with a drawn table on each page that is one. Only the first rows of a long one, with how many more there are. */
export function withCellsDrawn(diagram: Diagram): Diagram {
  if (!diagram.pages.some(hasCells)) return diagram;
  const pages = diagram.pages.map((page): Page => {
    const { cells, ...rest } = page;
    if (cells === undefined) return page;
    const things = drawnOn(cells);
    const more = cells.rows.length - MOST.rows;
    const [table] = things;
    const last: readonly Thing[] =
      more > 0 && table?.kind === 'shape'
        ? [
            {
              ...table,
              id: sure(ThingId, 'more'),
              shape: 'text',
              box: { x: 0, y: MOST.rows * HEIGHT, width: 120, height: HEIGHT },
              text: richOf(`+ ${more.toLocaleString('en')}`),
            },
          ]
        : [];
    return { ...rest, things: [...page.things, ...things, ...last] };
  });
  return { ...diagram, pages };
}
