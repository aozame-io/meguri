/** Arrows that lie on the ground of a drawing seen from above a corner: `mxgraph.aws3d.…`. Drawn by us. */
import { Color, sure } from '../brands';
import { box, type Form, type Part } from './form';
import { closed, ellipse, open, type Path } from './path';

/** The colors that these have in every drawing, whatever is said for them. */
const [SAND, SEA] = ['#f2b735', sure(Color, '#2d6195')];
type Spot = readonly [along: number, aside: number];
/** Which corner it goes to: every one of them is drawn as if it went to the lower right one. */
type Corner = 'se' | 'sw' | 'ne' | 'nw';
type On = (spot: Spot) => readonly [number, number];
const ground =
  (w: number, h: number, corner: Corner): On =>
  ([along, aside]) => {
    const [x, y] = [along + aside, ((along - aside) * h) / Math.max(1, w)];
    return [corner.endsWith('w') ? w - x : x, corner.startsWith('n') ? h - y : y];
  };
/** Both sides of what is the same on the right as on the left: there and back again. */
const mirrored = (spots: readonly Spot[]): Spot[] => [
  ...spots,
  ...spots.toReversed().map(([along, aside]): Spot => [along, -aside]),
];
const laid = (on: On, spots: readonly Spot[]): Path => closed(...mirrored(spots).map(on));

const [LONG, HALF, NECK, SHAFT] = [21, 5, 18, 1.5];
const headTo = (on: On, tip: number, way: 1 | -1): Path =>
  laid(on, [
    [tip, 0],
    [tip - way * LONG, HALF],
    [tip - way * NECK, 0],
  ]);
const colored = (path: Path): Part => ({ path, as: 'plain', own: { fill: SEA } });
const dashes = (path: Path): Part => ({
  path,
  as: 'ink',
  own: { stroke: SEA },
  pen: { exact: 4, dash: [3, 3] },
});
const dashed = (corner: Corner, heads: 0 | 1 | 2): Form => ({
  isBare: true,
  outline: box,
  on(w, h) {
    const on = ground(w, h, corner);
    const [from, to] = [heads === 2 ? NECK : 0, heads === 0 ? w : w - NECK];
    return [
      dashes(open(on([from, 0]), on([to, 0]))),
      ...(heads > 0 ? [colored(headTo(on, w, 1))] : []),
      ...(heads === 2 ? [colored(headTo(on, 0, -1))] : []),
    ];
  },
});
const thin = (corner: Corner): Form => ({
  outline: (w, h) =>
    laid(ground(w, h, corner), [
      [0, SHAFT],
      [w - NECK, SHAFT],
      [w - LONG, HALF],
      [w, 0],
    ]),
  on(w, h) {
    const [x, y] = ground(w, h, corner)([4, 0]);
    return [{ path: ellipse(x - 5, y - 3, 10, 6), as: 'paper' }];
  },
});
const flat = (corner: Corner, spotsOf: (w: number, by: number) => readonly Spot[]): Form => ({
  isBare: true,
  outline: box,
  on: (w, h) => [
    {
      path: laid(ground(w, h, corner), spotsOf(w, Math.min(1, w / 125))),
      as: 'plain',
      own: { fill: SAND },
    },
  ],
});

export const ISO_FORMS: readonly (readonly [string, Form])[] = Object.entries<Form>({
  arrowSE: thin('se'),
  arrowSW: thin('sw'),
  arrowNE: thin('ne'),
  arrowNW: thin('nw'),
  dashedEdge: dashed('ne', 1),
  dashedEdgeDouble: dashed('se', 2),
  dashedArrowlessEdge: dashed('se', 0),
  flatEdge: flat('ne', (w, by) => [
    [15 * by, 15 * by],
    [w - 30 * by, 15 * by],
    [w - 30 * by, 30 * by],
    [w, 0],
  ]),
  // A head on both ends, with a gap between each and what is as wide as they are
  flatDoubleEdge: flat('se', (w, by) => [
    [15 * by, 0],
    [46 * by, 46 * by],
    [46 * by, 31 * by],
    [61 * by, 31 * by],
    [61 * by, 46 * by],
    [w - 61 * by, 46 * by],
    [w - 61 * by, 31 * by],
    [w - 46 * by, 31 * by],
    [w - 46 * by, 46 * by],
    [w - 15 * by, 0],
  ]),
}).map(([name, form]) => [`mxgraph.aws3d.${name}`, form]);
