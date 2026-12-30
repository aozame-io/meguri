/** Where the blocks of a block diagram stand: a grid of cells that are all as large as the largest of them. */
import type { Box } from '../canvas/geometry';
import type { Measure } from '../draw/text';
import { TEXT_LOOK, type Shape } from '../model';
import { highFor } from './sheet';
import { middleOf, type Side } from './side';

const [GAP, PAD, HEAD, LEAST] = [16, 12, 26, 56];
type Size = { readonly width: number; readonly height: number };
type Cell = {
  readonly one: Block;
  readonly row: number;
  readonly column: number;
  readonly size: number;
};
export type Block = {
  readonly at: number | undefined;
  readonly id: string;
  label: string;
  form: string;
  turn: number;
  flipped: boolean;
  readonly size: number;
  readonly isGroup: boolean;
  readonly home: Block | undefined;
  /** What lies in it, with the empty places. */
  readonly inner: (Block | number)[];
  columns: number | undefined;
};
export const groupOf = (one: Pick<Block, 'at' | 'id' | 'home' | 'size'>): Block => ({
  ...one,
  label: '',
  form: 'swimlane',
  turn: 0,
  flipped: false,
  isGroup: true,
  inner: [],
  columns: undefined,
});
const cellsIn = (inner: readonly (Block | number)[]): number =>
  inner.reduce<number>((sum, one) => sum + (typeof one === 'number' ? one : one.size), 0);

const columnsOf = ({ columns, inner }: Block): number => Math.max(1, columns ?? cellsIn(inner));
/** Which row each one stands in, and where it begins there. */
const cellsOf = (block: Block): Cell[] => {
  const columns = columnsOf(block);
  let cell = 0;
  return block.inner.flatMap((one) => {
    const size = Math.min(columns, typeof one === 'number' ? 1 : one.size);
    if (typeof one === 'number') {
      cell += one;
      return [];
    }
    if ((cell % columns) + size > columns) cell += columns - (cell % columns);
    const [row, column] = [Math.floor(cell / columns), cell % columns];
    cell += size;
    return [{ one, row, column, size }];
  });
};
const rowsOf = (block: Block): number => Math.max(1, ...cellsOf(block).map(({ row }) => row + 1));
export const headOf = ({ label }: Block): number => (label === '' ? 0 : HEAD);
/** The boxes of all in one, the outer ones first. */
export function boxesOf(root: Block, measure: Measure): Map<Block, Box> {
  const sizes = new Map<Block, Size>();
  const sizeOf = (block: Block): Size => {
    const known = sizes.get(block);
    if (known !== undefined) return known;
    let size: Size;
    if (block.isGroup) {
      const cells = cellsOf(block).map(({ one, size: wide }) => {
        const { width, height } = sizeOf(one);
        return { width, height, wide };
      });
      const width = Math.max(
        LEAST,
        ...cells.map((one) => (one.width - GAP * (one.wide - 1)) / one.wide),
      );
      const height = Math.max(40, ...cells.map((one) => one.height));
      const [columns, rows] = [columnsOf(block), rowsOf(block)];
      const pad = block === root ? 0 : 2 * PAD;
      size = {
        width: columns * (width + GAP) - GAP + pad,
        height: rows * (height + GAP) - GAP + pad + headOf(block),
      };
    } else {
      const text1 = Math.min(200, Math.ceil(measure(block.label, TEXT_LOOK)) + 28);
      const isRound = !['rectangle', 'roundedRectangle', 'terminator', 'process'].includes(
        block.form,
      );
      const height = Math.max(40, highFor(measure, block.label, text1 - 16) + 20);
      size = isCircle(block)
        ? { width: Math.max(height, text1), height: Math.max(height, text1) }
        : isRound
          ? { width: Math.max(LEAST, text1 + 24), height: height + 24 }
          : { width: Math.max(LEAST, text1), height };
    }
    sizes.set(block, size);
    return size;
  };
  const boxes = new Map<Block, Box>();
  const lay = (block: Block, box: Box): void => {
    const pad = block === root ? 0 : PAD;
    const [columns, rows, top] = [columnsOf(block), rowsOf(block), headOf(block)];
    const width = (box.width - 2 * pad + GAP) / columns - GAP;
    const height = (box.height - 2 * pad - top + GAP) / rows - GAP;
    cellsOf(block).forEach(({ one, row, column, size }) => {
      const place = {
        x: box.x + pad + column * (width + GAP),
        y: box.y + pad + top + row * (height + GAP),
        width: size * (width + GAP) - GAP,
        height,
      };
      boxes.set(one, place);
      if (one.isGroup) lay(one, place);
    });
  };
  lay(root, { x: 0, y: 0, ...sizeOf(root) });
  return boxes;
}
const isCircle = ({ form }: Block): boolean => form === 'circle' || form === 'doubleCircle';
/** A circle is as wide as it is high, however much room there is. */
export function boxFor(block: Block, box: Box): Box {
  if (!isCircle(block)) return turned(box, block.turn);
  const size = Math.min(box.width, box.height);
  return {
    x: box.x + (box.width - size) / 2,
    y: box.y + (box.height - size) / 2,
    width: size,
    height: size,
  };
}
/** The box that fills this one when it is turned. */
const turned = (box: Box, by: number): Box =>
  by % 180 === 0
    ? box
    : {
        x: box.x + (box.width - box.height) / 2,
        y: box.y - (box.width - box.height) / 2,
        width: box.height,
        height: box.width,
      };

/** A number that is larger for what is read later. */
export function rowOf(shape: Shape, { things, boxOf }: Side): number {
  const own = middleOf(boxOf(shape));
  const beside = things
    .filter(
      (one): one is Shape =>
        one.kind === 'shape' && one.parent === shape.parent && one.shape !== 'text',
    )
    .map((one) => ({ y: middleOf(boxOf(one)).y, high: boxOf(one).height }))
    .toSorted((a, b) => a.y - b.y);
  let [row, from] = [0, -Infinity];
  let found = 0;
  beside.forEach(({ y, high }) => {
    if (y - from > Math.min(high, 40) / 2) [row, from] = [row + 1, y];
    if (y <= own.y) found = row;
  });
  return found * 100_000 + own.x;
}
