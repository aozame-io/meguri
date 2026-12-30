/** Where the services of an architecture stand: the sides that a line joins say which way the next one is. */
import type { Box, Point } from '../canvas/geometry';

export type Pull = {
  readonly from: string;
  readonly to: string;
  readonly out: string;
  readonly into: string;
  /** It only lines them up, where no line says more. */
  readonly isLoose?: boolean;
};
type Item = { readonly name: string; readonly form: string; readonly home: string | undefined };
/** Whether what one lies in is there, and is not in itself. */
export const hasHome = (
  one: Item,
  items: ReadonlyMap<string, Item>,
  inner: readonly string[] = [],
): boolean => {
  if (one.home === undefined) return true;
  const outer = items.get(one.home);
  if (outer?.form !== 'group' || outer === one || inner.includes(outer.name)) return false;
  return hasHome(outer, items, [...inner, one.name]);
};

type Size = { readonly width: number; readonly height: number };

const [PAD, HEAD, APART, NAMED] = [24, 28, 56, 22];
const AWAY: Readonly<Record<string, Point>> = {
  L: { x: -1, y: 0 },
  R: { x: 1, y: 0 },
  T: { x: 0, y: -1 },
  B: { x: 0, y: 1 },
};
const NOWHERE: Point = { x: 0, y: 0 };
function stepOf({ out, into }: Pull): Point {
  const [a, b] = [AWAY[out] ?? NOWHERE, AWAY[into] ?? NOWHERE];
  const [x, y] = [Math.sign(a.x - b.x), Math.sign(a.y - b.y)];
  return x === 0 && y === 0 ? { x: 1, y: 0 } : { x, y };
}
const at = ({ x, y }: Point): string => `${String(x)} ${String(y)}`;

/** The cells of those in one group, by columns and rows. */
function cellsOf(names: readonly string[], pulls: readonly Pull[]): Map<string, Point> {
  const cells = new Map<string, Point>();
  const taken = new Set<string>();
  const put = (name: string, wish: Point, aside: Point): void => {
    let cell = wish;
    // oxlint-disable-next-line no-restricted-syntax -- goes on until a cell is free
    while (taken.has(at(cell))) cell = { x: cell.x + aside.x, y: cell.y + aside.y };
    cells.set(name, cell);
    taken.add(at(cell));
  };
  const ways = pulls.flatMap((pull) => {
    const step = stepOf(pull);
    const back = { x: -step.x, y: -step.y };
    return [
      { ...pull, step },
      { ...pull, from: pull.to, to: pull.from, step: back },
    ];
  });
  names.forEach((first) => {
    if (cells.has(first)) return;
    const right = Math.max(-1, ...[...cells.values()].map(({ x }) => x)) + 1;
    put(first, { x: right, y: 0 }, { x: 1, y: 0 });
    const next = [first];
    [false, true].forEach((isLoose) => {
      // oxlint-disable-next-line no-restricted-syntax -- the list grows while it is gone through
      for (const from of next) {
        ways
          .filter((way) => way.from === from && (isLoose || way.isLoose !== true))
          .forEach(({ to, step }) => {
            const cell = cells.get(from) ?? NOWHERE;
            if (cells.has(to)) return;
            const aside = step.x === 0 ? { x: 1, y: 0 } : { x: 0, y: 1 };
            put(to, { x: cell.x + step.x, y: cell.y + step.y }, aside);
            next.push(to);
          });
      }
    });
  });
  return cells;
}

/** The boxes of all, on the sheet. */
export function placesIn(items: readonly Item[], pulls: readonly Pull[]): Map<string, Box> {
  const homes = new Map(items.map(({ name, home }) => [name, home]));
  const boxes = new Map<string, Box>();
  /** What stands for one within a group: itself, or the group in between that it lies in. */
  const seenIn = (name: string | undefined, home: string | undefined): string | undefined =>
    name === undefined || !homes.has(name)
      ? undefined
      : homes.get(name) === home
        ? name
        : seenIn(homes.get(name), home);
  const inner = new Map<string, Map<string, Box>>();
  const layIn = (home: string | undefined): Size => {
    const own = items.filter((one) => one.home === home);
    if (own.length === 0) return { width: 120, height: 60 };
    const sizes = new Map(
      own.map(({ name, form }): [string, Size] => {
        if (form === 'group') {
          const { width, height } = layIn(name);
          return [name, { width: width + 2 * PAD, height: height + 2 * PAD + HEAD }];
        }
        if (form === 'junction') return [name, { width: 14, height: 14 }];
        return [
          name,
          form === 'rectangle' ? { width: 110, height: 56 } : { width: 60, height: 60 },
        ];
      }),
    );
    const seen = pulls.flatMap((pull): Pull[] => {
      const [from, to] = [seenIn(pull.from, home), seenIn(pull.to, home)];
      return from === undefined || to === undefined || from === to ? [] : [{ ...pull, from, to }];
    });
    const cells = cellsOf(
      own.map(({ name }) => name),
      seen,
    );
    const along = (axis: 'x' | 'y', side: 'width' | 'height', more: number) => {
      const numbers = [...new Set([...cells.values()].map((cell) => cell[axis]))].toSorted(
        (a, b) => a - b,
      );
      const starts = new Map<number, { from: number; size: number }>();
      let from = 0;
      numbers.forEach((number) => {
        const size = Math.max(
          ...own.map(({ name }) =>
            cells.get(name)?.[axis] === number ? (sizes.get(name)?.[side] ?? 0) : 0,
          ),
        );
        starts.set(number, { from, size });
        from += size + more;
      });
      return { starts, whole: from - more };
    };
    const [columns, rows] = [along('x', 'width', APART + 24), along('y', 'height', APART + NAMED)];
    inner.set(
      home ?? '',
      new Map(
        own.map(({ name }) => {
          const { x, y } = cells.get(name) ?? NOWHERE;
          const { width, height } = sizes.get(name) ?? { width: 0, height: 0 };
          const [column, row] = [columns.starts.get(x), rows.starts.get(y)];
          return [
            name,
            {
              x: (column?.from ?? 0) + ((column?.size ?? 0) - width) / 2,
              y: (row?.from ?? 0) + ((row?.size ?? 0) - height) / 2,
              width,
              height,
            },
          ];
        }),
      ),
    );
    // The names below the last row need room too
    return { width: columns.whole, height: rows.whole + NAMED };
  };
  layIn(undefined);
  const placeIn = (home: string, corner: Point): void => {
    inner.get(home)?.forEach((box, name) => {
      const own = { ...box, x: box.x + corner.x, y: box.y + corner.y };
      boxes.set(name, own);
      if (inner.has(name)) placeIn(name, { x: own.x + PAD, y: own.y + PAD + HEAD });
    });
  };
  placeIn('', NOWHERE);
  return boxes;
}
