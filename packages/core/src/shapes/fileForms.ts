/**
 * Forms that files of diagrams.net ask for by a name of theirs, and that the list of shapes does not offer. Drawn by us
 * after what the names say, with the numbers that such files have for them.
 */
import { ARROW_FORMS } from './arrowForms';
import { BASIC } from './basicForms';
import { BASIC_SOLIDS } from './basicSolids';
import { ELECTRIC_FORMS } from './electricForms';
import { box, corners, ink, inks, type Form, type Params, type Part } from './form';
import { INFOGRAPHIC_FORMS } from './infographicForms';
import { ISO_FORMS } from './isoForms';
import { LEAN_FORMS } from './leanForms';
import { MOCK } from './mockForms';
import { MORE_ARROWS } from './moreArrowForms';
import { MORE_BASIC } from './moreBasicForms';
import { closed, CLOSE, curve, ellipse, jump, line, mapped, open, type Path } from './path';
import { PLAN_FORMS } from './planForms';
import { SYSML_FORMS } from './sysmlForms';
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

/** A cube seen from a corner is as wide as it can be without being stretched, and stands in the middle. */
function cubeIn(w: number, h: number) {
  const wide = Math.min(w, h * 0.93);
  const [x, y] = [(w - wide) / 2, (h - wide / 0.93) / 2];
  return {
    left: x,
    right: w - x,
    top: y,
    bottom: h - y,
    reach: (wide / 2) * Math.tan(Math.PI / 6),
  };
}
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
    'lollipop',
    {
      isBare: true,
      outline: box,
      on(w, h) {
        const ball = Math.min(w, h / 2);
        return [
          { path: ellipse((w - ball) / 2, 0, ball, ball), as: 'paper' },
          ink(open([w / 2, ball], [w / 2, h])),
        ];
      },
    },
  ],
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
      outline(w, h) {
        const { left, right, top, bottom, reach } = cubeIn(w, h);
        return closed(
          [w / 2, top],
          [right, top + reach],
          [right, bottom - reach],
          [w / 2, bottom],
          [left, bottom - reach],
          [left, top + reach],
        );
      },
      on(w, h) {
        const { left, right, top, bottom, reach } = cubeIn(w, h);
        const y = top + 2 * reach;
        return inks(
          open([left, top + reach], [w / 2, y], [right, top + reach]),
          open([w / 2, y], [w / 2, bottom]),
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
  ...named('basic', MORE_BASIC),
  ...named('basic', BASIC_SOLIDS),
  ...named('arrows2', ARROW_FORMS),
  ...named('arrows2', MORE_ARROWS),
  ...named('mockup', MOCK),
  ...SYSML_FORMS,
  ...PLAN_FORMS,
  ...INFOGRAPHIC_FORMS,
  ...ELECTRIC_FORMS,
  ...LEAN_FORMS,
  ...ISO_FORMS,
  [
    'mxgraph.ios7ui.horLines',
    {
      isBare: true,
      outline: box,
      on: (w, h) => [
        { path: box(w, h), as: 'plain' },
        ...inks(open([0, 0], [w, 0]), open([0, h], [w, h])),
      ],
    },
  ],
]);

/** The second edge inside, of a weak entity and of what joins it: as far from the first one on every side. */
const inner =
  (
    path: (w: number, h: number) => Path,
    slant: (w: number, h: number) => readonly [x: number, y: number],
  ) =>
  (w: number, h: number, params: Params): Part[] => {
    const [x, y] = slant(w, h);
    return params['double'] === 1 && Math.min(w - 2 * x, h - 2 * y) > 0
      ? inks(mapped(path(w - 2 * x, h - 2 * y), (point) => ({ x: point.x + x, y: point.y + y })))
      : [];
  };
export const rectangle: Form = { outline: box, on: inner(box, () => [INSIDE, INSIDE]) };
const diamond = corners([0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]);
export const rhombus: Form = {
  outline: diamond,
  on: inner(diamond, (w, h) => {
    const far = INSIDE * Math.hypot(w, h);
    return [far / h, far / w];
  }),
};
