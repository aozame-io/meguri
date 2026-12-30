/**
 * The marks of what is turned in space. SVG only knows pictures that are moved, turned and pulled, so a line is drawn
 * through its points where they are seen, and a text or a picture in small three-sided pieces, each pulled by itself.
 */
import { boxAround, middle, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, tidyPart, type Mark } from '../canvas/marks';
import { matrixOf, realOf, times, type Matrix } from '../painter/forms';
import { open, pathText, type Path } from '../shapes/path';
import { formIn, inPieces, putBy } from './formPoints';
import { seenAt, type Lens } from './lens';
import { renamed } from './renaming';

const isFlat = ({ 2: far }: Lens): boolean => far[0] === 0 && far[1] === 0;
const matrixText = (matrix: Matrix): string =>
  // Parts of a length need more digits than a place
  `matrix(${matrix.map((value, i) => String(i < 4 ? Math.round(value * 1e6) / 1e6 : tidyPart(value))).join(' ')})`;
const AS_IT_IS: Matrix = [1, 0, 0, 1, 0, 0];
const through = ([a, b, c, d, e, f]: Matrix, { x, y }: Point): Point => ({
  x: a * x + c * y + e,
  y: b * x + d * y + f,
});

const FORM_NAMES: ReadonlySet<string> = new Set(
  'd x y width height x1 y1 x2 y2 cx cy r rx ry transform'.split(' '),
);
const LENGTHS = ['stroke-width', 'stroke-dashoffset'] as const;

/** So large may a piece be, for what is seen to be off by less than a part of a pixel. */
const LARGEST = 24;
const MOST_ROWS = 24;
const countFor = (long: number): number =>
  Math.min(MOST_ROWS, Math.max(1, Math.ceil(long / LARGEST)));
/** The step that puts three points where three others are. */
function stepBetween(
  from: readonly [Point, Point, Point],
  to: readonly [Point, Point, Point],
): Matrix {
  const [a, b, c] = from;
  const [p, q, r] = to;
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y];
  const all = ux * vy - uy * vx;
  const row = (at: 'x' | 'y'): readonly [number, number, number] => {
    const [du, dv] = [q[at] - p[at], r[at] - p[at]];
    const [m, n] = [(du * vy - dv * uy) / all, (dv * ux - du * vx) / all];
    return [m, n, p[at] - m * a.x - n * a.y];
  };
  const [across, down] = [row('x'), row('y')];
  return [across[0], down[0], across[1], down[1], across[2], down[2]];
}
/** A little larger on all sides, so that no line is seen between two pieces. */
function widened(corners: readonly [Point, Point, Point]): Path {
  const spot = {
    x: (corners[0].x + corners[1].x + corners[2].x) / 3,
    y: (corners[0].y + corners[1].y + corners[2].y) / 3,
  };
  const far = corners.map(({ x, y }) => {
    const long = Math.hypot(x - spot.x, y - spot.y) || 1;
    return [x + ((x - spot.x) / long) * 0.7, y + ((y - spot.y) / long) * 0.7] as const;
  });
  return [...open(...far), { by: 'close' }];
}

const boxOf = ({ attrs }: Mark): Box => ({
  x: realOf(attrs['x']),
  y: realOf(attrs['y']),
  width: realOf(attrs['width']),
  height: realOf(attrs['height']),
});
const lettersIn = (of: Mark | string): string =>
  typeof of === 'string' ? of : of.children.map(lettersIn).join('');
const sizesIn = (of: Mark | string): number[] =>
  typeof of === 'string' ? [] : [realOf(of.attrs['font-size']), ...of.children.flatMap(sizesIn)];
/** About all that a text takes up: a little more does no harm. */
const roomOf = (one: Mark): Box => {
  const size = Math.max(...sizesIn(one)) || 16;
  const text = lettersIn(one);
  const wide = Array.from(text, (letter) => (letter > '\u{2E7F}' ? 1.1 : 0.75)).reduce(
    (sum, part) => sum + part * size + realOf(one.attrs['letter-spacing']),
    size,
  );
  const from = { middle: 0.5, end: 1 }[String(one.attrs['text-anchor'])] ?? 0;
  const x = realOf(one.attrs['x']) - wide * from - (from === 0 ? size / 4 : 0);
  return { x, y: realOf(one.attrs['y']) - size * 1.2, width: wide, height: size * 1.7 };
};

/** Everything of one thing, seen through the lens. `name`: for what is defined for it, which nothing else is called. */
function drawnThrough(whole: Mark, lens: Lens, name: string): Mark {
  let count = 0;
  const fresh = (): string => {
    count += 1;
    return `${name}-${String(count)}`;
  };
  const byId = new Map<string, Mark>();
  const collect = (one: Mark): void => {
    if (one.attrs['id'] !== undefined) byId.set(String(one.attrs['id']), one);
    one.children.forEach((child) => {
      if (typeof child !== 'string') collect(child);
    });
  };
  collect(whole);
  /** A pattern lies on the sheet, and does not go along with the points of the form. */
  const isPattern = (paint: Mark['attrs'][string]): boolean => {
    const id = /^url\(#(?<id>.+)\)$/u.exec(String(paint ?? ''))?.groups?.['id'];
    return id !== undefined && byId.get(id)?.tag === 'pattern';
  };

  /** In pieces, for what has no points of its own. `room`: all that is drawn of it, as it counts itself. */
  const pieced = (one: Mark, by: Matrix, { x, y, width, height }: Box): Mark => {
    const wide = Math.hypot(by[0], by[1]) * width;
    const high = Math.hypot(by[2], by[3]) * height;
    const [columns, rows] = [countFor(wide), countFor(high)];
    const id = fresh();
    const seen = (at: Point): Point => seenAt(lens, through(by, at));
    const corner = (column: number, row: number): Point => ({
      x: x + (width * column) / columns,
      y: y + (height * row) / rows,
    });
    const pieces = Array.from({ length: columns * rows }, (_, i) => {
      const [column, row] = [i % columns, Math.floor(i / columns)];
      const [a, b, c, d] = [
        corner(column, row),
        corner(column + 1, row),
        corner(column + 1, row + 1),
        corner(column, row + 1),
      ];
      return [
        [a, b, c],
        [a, c, d],
      ] as const;
    }).flat();
    const { 'data-thing': thing, ...attrs } = one.attrs;
    return mark('g', { 'data-thing': thing }, [
      mark('defs', {}, [mark('g', { id }, [{ ...one, attrs }])]),
      ...pieces.map((from) => {
        const to = [seen(from[0]), seen(from[1]), seen(from[2])] as const;
        const cut = fresh();
        return mark('g', { 'clip-path': `url(#${cut})` }, [
          mark('clipPath', { id: cut }, [mark('path', { d: pathText(widened(to)) })]),
          mark('use', { href: `#${id}`, transform: matrixText(stepBetween(from, to)) }),
        ]);
      }),
    ]);
  };

  const within = (one: Mark, by: Matrix): Mark => {
    const { tag, attrs } = one;
    const now = attrs['transform'] === undefined ? by : times(by, matrixOf(attrs['transform']));
    const { transform: _, ...rest } = attrs;
    const bare: Mark = { ...one, attrs: rest };
    if (tag === 'text')
      // Or else WebKit has other widths for the letters at each size, and no piece fits the next
      return pieced(
        { ...bare, attrs: { ...rest, 'text-rendering': 'geometricPrecision' } },
        now,
        roomOf(one),
      );
    if (tag === 'image' || tag === 'svg') return pieced(bare, now, boxOf(one));
    if (tag === 'use') {
      const of = byId.get(String(attrs['href'] ?? '').slice(1));
      if (of === undefined) return bare;
      const { id: _id, ...own } = of.attrs;
      return within({ ...of, attrs: own }, now);
    }
    if (tag === 'filter') {
      // Its room was that of the thing on the sheet
      const { filterUnits: _units, x: _x, y: _y, width: _w, height: _h, ...own } = attrs;
      return { ...one, attrs: { ...own, x: '-100%', y: '-100%', width: '300%', height: '300%' } };
    }
    if (tag === 'g' || tag === 'clipPath' || tag === 'a' || tag === 'defs' || tag === 'mask')
      return {
        ...bare,
        children: one.children.map((child) =>
          typeof child === 'string' ? child : within(child, now),
        ),
      };
    const form = formIn(one);
    if (form === undefined && tag !== 'rect' && tag !== 'path') return one;
    const points = (form ?? []).flatMap((move) => (move.by === 'close' ? [] : [move.to]));
    const room = tag === 'rect' ? boxOf(one) : (boxAround(points) ?? boxOf(one));
    if (form === undefined || isPattern(attrs['fill'])) {
      const wide = realOf(attrs['stroke-width'], 1);
      const { x, y, width, height } = room;
      return pieced(bare, now, {
        x: x - wide,
        y: y - wide,
        width: width + 2 * wide,
        height: height + 2 * wide,
      });
    }
    const seen = (at: Point): Point => seenAt(lens, through(now, at));
    const spot = middle(room);
    const at = seen(spot);
    const right = seen({ x: spot.x + 1, y: spot.y });
    const below = seen({ x: spot.x, y: spot.y + 1 });
    const size = Math.sqrt(
      Math.abs((right.x - at.x) * (below.y - at.y) - (right.y - at.y) * (below.x - at.x)),
    );
    const kept = Object.fromEntries(Object.entries(rest).filter(([key]) => !FORM_NAMES.has(key)));
    const dash = rest['stroke-dasharray'];
    const isLined = rest['stroke'] !== undefined && rest['stroke'] !== 'none';
    return {
      ...one,
      tag: 'path',
      attrs: {
        ...kept,
        d: pathText(putBy(inPieces(form), seen)),
        ...(isLined && {
          ...Object.fromEntries(
            LENGTHS.flatMap((key) =>
              key === 'stroke-width' || rest[key] !== undefined
                ? [[key, tidy(realOf(rest[key], key === 'stroke-width' ? 1 : 0) * size)]]
                : [],
            ),
          ),
          ...(dash !== undefined && {
            'stroke-dasharray': String(dash)
              .split(/[\s,]+/u)
              .map((long) => String(tidy(Number(long) * size)))
              .join(' '),
          }),
        }),
      },
    };
  };
  return within(whole, AS_IT_IS);
}

const wordOf = (key: string): string => key.replaceAll(/[^\w-]/gu, '_');
/** What cuts a thing off, where it is seen. */
export function tiltedEdge(edge: Mark, lens: Lens, key: string): Mark {
  const word = wordOf(key);
  return renamed(drawnThrough(edge, lens, `meguri-lens-${word}`), `-${word}`);
}
/** A thing in a shape that is turned in space, or that shape itself. */
export function tilted(whole: Mark, lens: Lens, key: string): Mark {
  if (!isFlat(lens)) return { ...tiltedEdge(whole, lens, key), key };
  const [across, down, { 2: far }] = lens;
  const by: Matrix = [
    across[0] / far,
    down[0] / far,
    across[1] / far,
    down[1] / far,
    across[2] / far,
    down[2] / far,
  ];
  return mark('g', { transform: matrixText(by) }, [whole], key);
}
