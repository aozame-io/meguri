/**
 * Forms that files of diagrams.net ask for by a name of theirs, and that the list of shapes does not offer. Drawn by us
 * after what the names say, with the numbers that such files have for them.
 */
import { BASIC } from './basicForms';
import { box, corners, ink, inks, lengthOf, type Form, type Params } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, open } from './path';
import { around, disc, half, whole } from './turns';

const reel: Form = {
  outline: disc,
  on: (w, h) => inks(open([w / 2, h], [w, h])),
};
const socket: Form = { isBare: true, outline: box, on: (w, h) => inks(half(w, h)) };

const FLOWCHART = {
  annotation_1: {
    isBare: true,
    outline: box,
    on: (w, h) => inks(open([w, 0], [0, 0], [0, h], [w, h])),
  },
  annotation_2: {
    isBare: true,
    outline: box,
    on: (w, h) =>
      inks(open([w, 0], [w / 2, 0], [w / 2, h], [w, h]), open([0, h / 2], [w / 2, h / 2])),
  },
  direct_data: {
    outline(w, h) {
      const lid = Math.min(w / 4, h / 4);
      return [
        jump(lid, 0),
        line(w - lid, 0),
        ...around([w - lid, h / 2, lid, h / 2], 0, 0.5),
        line(lid, h),
        ...around([lid, h / 2, lid, h / 2], 0.5, 1),
        CLOSE,
      ];
    },
    on(w, h) {
      const lid = Math.min(w / 4, h / 4);
      return inks([jump(w - lid, h), ...around([w - lid, h / 2, lid, h / 2], 0.5, 1)]);
    },
  },
  extract_or_measurement: { outline: corners([0.5, 0], [1, 1], [0, 1]) },
  merge_or_storage: { outline: corners([0, 0], [1, 0], [0.5, 1]) },
  parallel_mode: {
    isBare: true,
    outline: box,
    on: (w, h) => inks(open([0, 0], [w, 0]), open([0, h], [w, h])),
  },
  sequential_data: reel,
  transfer: {
    outline: corners([0, 0.25], [0.7, 0.25], [0.7, 0], [1, 0.5], [0.7, 1], [0.7, 0.75], [0, 0.75]),
  },
} as const satisfies Record<string, Form>;

/** `dy` is how much of the height the shaft leaves free, and `dx` how long the head is. */
const shaft = (h: number, params: Params): number =>
  (Math.min(1, Math.max(0, params['dy'] ?? 0.6)) * h) / 2;
const ARROWS = {
  arrow: {
    outline(w, h, params) {
      const [side, neck] = [shaft(h, params), w - lengthOf(params, 'dx', 40, w)];
      const notch = lengthOf(params, 'notch', 0, w);
      return closed(
        [0, side],
        [neck, side],
        [neck, 0],
        [w, h / 2],
        [neck, h],
        [neck, h - side],
        [0, h - side],
        [notch, h / 2],
      );
    },
  },
  twoWayArrow: {
    outline(w, h, params) {
      const [side, head] = [shaft(h, params), lengthOf(params, 'dx', 35, w / 2)];
      return closed(
        [0, h / 2],
        [head, 0],
        [head, side],
        [w - head, side],
        [w - head, 0],
        [w, h / 2],
        [w - head, h],
        [w - head, h - side],
        [head, h - side],
        [head, h],
      );
    },
  },
} as const satisfies Record<string, Form>;

/** How far the edges of a cube seen from a corner go down over half of its width. */
const slope = (w: number, h: number, params: Params): number =>
  Math.min(
    h / 2,
    (w / 2) * Math.tan((Math.max(1, Math.min(60, params['isoAngle'] ?? 15)) * Math.PI) / 180),
  );
/** How far the second edge is inside of the first one. */
const INSIDE = 4;
/** The number that says that an ellipse has its line from top to bottom. A file has a word for it. */
export const LINE_DOWN = 'lineDown';

const named = (before: string, forms: Readonly<Record<string, Form>>): [string, Form][] =>
  Object.entries(forms).map(([name, form]) => [`mxgraph.${before}.${name}`, form]);

export const FILE_FORMS: ReadonlyMap<string, Form> = new Map<string, Form>([
  ['or', { outline: (w, h) => [...half(w, h), CLOSE] }],
  [
    'xor',
    { outline: (w, h) => [...half(w, h), curve(w / 3, (h * 2) / 3, w / 3, h / 3, 0, 0), CLOSE] },
  ],
  ['tapeData', reel],
  [
    'lineEllipse',
    {
      outline: disc,
      on: (w, h, params) =>
        inks(params[LINE_DOWN] === 1 ? open([w / 2, 0], [w / 2, h]) : open([0, h / 2], [w, h / 2])),
    },
  ],
  [
    'switch',
    {
      outline: (w, h) => [
        jump(0, 0),
        curve(w / 3, h / 3, (w * 2) / 3, h / 3, w, 0),
        curve((w * 2) / 3, h / 3, (w * 2) / 3, (h * 2) / 3, w, h),
        curve((w * 2) / 3, (h * 2) / 3, w / 3, (h * 2) / 3, 0, h),
        curve(w / 3, (h * 2) / 3, w / 3, h / 3, 0, 0),
        CLOSE,
      ],
    },
  ],
  [
    'crossbar',
    {
      isBare: true,
      outline: box,
      on: (w, h) => inks(open([0, h / 2], [w, h / 2]), open([0, 0], [0, h]), open([w, 0], [w, h])),
    },
  ],
  ['startState', { outline: disc }],
  [
    'endState',
    {
      isBare: true,
      outline: disc,
      on(w, h) {
        const gap = Math.min(INSIDE, w / 5, h / 5);
        return [
          ink(disc(w, h)),
          { path: ellipse(gap, gap, w - 2 * gap, h - 2 * gap), as: 'paper' },
        ];
      },
    },
  ],
  ['requiredInterface', socket],
  ['requires', socket],
  [
    'providedRequiredInterface',
    {
      isBare: true,
      outline: box,
      on: (w, h) => [
        { path: ellipse(0, 2, Math.max(0, w - 4), Math.max(0, h - 4)), as: 'paper' },
        ink([jump(w / 2, 0), ...around(whole(w, h), 0, 0.5)]),
      ],
    },
  ],
  [
    'isoRectangle',
    {
      outline(w, h) {
        const reach = Math.min(h / 2, (w / 2) * Math.tan(Math.PI / 6));
        return closed([0, h / 2], [w / 2, h / 2 - reach], [w, h / 2], [w / 2, h / 2 + reach]);
      },
    },
  ],
  [
    'isoCube',
    {
      outline(w, h, params) {
        const reach = slope(w, h, params);
        return closed(
          [w / 2, 0],
          [w, reach],
          [w, h - reach],
          [w / 2, h],
          [0, h - reach],
          [0, reach],
        );
      },
      on(w, h, params) {
        const reach = slope(w, h, params);
        return inks(
          open([0, reach], [w / 2, 2 * reach], [w, reach]),
          open([w / 2, 2 * reach], [w / 2, h]),
        );
      },
    },
  ],
  [
    'associativeEntity',
    { outline: box, on: (w, h) => inks(closed([w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2])) },
  ],
  ['waypoint', { outline: (w, h) => ellipse(w / 2 - 3, h / 2 - 3, 6, 6) }],
  ...named('flowchart', FLOWCHART),
  ...named('basic', BASIC),
  ...named('arrows2', ARROWS),
]);

/** A rectangle that may have a second edge inside, as a weak entity has. */
export const rectangle: Form = {
  outline: box,
  on: (w, h, params) =>
    params['double'] === 1 && Math.min(w, h) > 2 * INSIDE
      ? inks(
          closed(
            [INSIDE, INSIDE],
            [w - INSIDE, INSIDE],
            [w - INSIDE, h - INSIDE],
            [INSIDE, h - INSIDE],
          ),
        )
      : [],
};
