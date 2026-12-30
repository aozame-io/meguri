/** Ribbons, callouts and solids of the infographic kind that files ask for by name. Drawn by us. */
import { box, inks, lengthOf, type Form, type Params, type Part } from './form';
import { closed, CLOSE, ellipse, jump, line, open, type Path } from './path';
import { around, spot } from './turns';

/** Part of a face that is turned away from the light. */
const dark = (path: Path, opacity: number): Part => ({
  path,
  as: 'plain',
  own: { fill: '#000000', opacity },
});
const light = (path: Path, opacity: number): Part => ({
  path,
  as: 'plain',
  own: { fill: '#ffffff', opacity },
});

/** A band with both ends folded behind it: how far each end reaches in, how far it hangs, and its notch. */
const folds = (w: number, h: number, params: Params) => {
  const back = lengthOf(params, 'dx', 22, w / 4);
  const down = lengthOf(params, 'dy', 17, h / 2);
  return { back, down, low: h - down, notch: lengthOf(params, 'notch', 15, back) };
};
const ribbon = (w: number, h: number, params: Params): Path => {
  const notch = params['notch'] ?? 0;
  const inwards = lengthOf({ by: params['notch1'] ?? notch }, 'by', 0, w);
  const outwards = lengthOf({ by: params['notch2'] ?? notch }, 'by', 0, w - inwards);
  const x = w - outwards;
  return closed([0, 0], [x, 0], [w, h / 2], [x, h], [0, h], [inwards, h / 2]);
};
/** How many steps the shade of a round side has. */
const STEPS = 16;
const rim = (w: number, h: number): number => Math.min(h / 2, 10, w / 4);
const barrel = (w: number, h: number): Path => {
  const by = rim(w, h);
  return [
    jump(0, by),
    ...around([w / 2, by, w / 2, by], 0.75, 1.25),
    line(w, h - by),
    ...around([w / 2, h - by, w / 2, by], 0.25, 0.75),
    CLOSE,
  ];
};
const cubed = (w: number, h: number, params: Params): number =>
  Math.min(
    h / 2,
    w * Math.tan((Math.max(1, Math.min(60, params['isoAngle'] ?? 15)) * Math.PI) / 200),
  );
/** How far the ball of a callout stands from the top, and where the small one hangs. */
function hung(w: number, h: number) {
  const ball = Math.min(w, h) * 0.8;
  const small = Math.min(6, h * 0.1);
  return { ball, small, pen: ball * 0.085, x: w / 2 };
}
const fold = (w: number, h: number, params: Params) => ({
  tip: lengthOf(params, 'dx2', 20, w / 2),
  back: lengthOf(params, 'dx', 20, w / 2),
  down: lengthOf(params, 'dy', 20, h / 2),
  notch: lengthOf(params, 'notch', 10, w / 2),
});

const FORMS: Readonly<Record<string, Form>> = {
  ribbonSimple: { outline: ribbon },
  cylinder: {
    outline: barrel,
    on(w, h) {
      const by = rim(w, h);
      // Darker in some steps towards the left
      return Array.from({ length: STEPS }, (_, i): Part => {
        const part = 1 - i / STEPS;
        const turn = 0.75 - Math.acos(1 - 2 * part) / (2 * Math.PI);
        const [upper, lower] = [by, h - by].map((y) => [w / 2, y, w / 2, by] as const);
        if (upper === undefined || lower === undefined) return dark([], 0);
        return dark(
          [
            jump(0, by),
            ...around(upper, 0.75, turn),
            line(...spot(lower, turn)),
            ...around(lower, turn, 0.75),
            CLOSE,
          ],
          0.03,
        );
      });
    },
    inside(w, h) {
      const by = rim(w, h);
      return { x: 0, y: 2 * by, width: w, height: Math.max(0, h - 3 * by) };
    },
  },
  shadedCube: {
    outline(w, h, params) {
      const by = cubed(w, h, params);
      return closed([w / 2, 0], [w, by], [w, h - by], [w / 2, h], [0, h - by], [0, by]);
    },
    on(w, h, params) {
      const by = cubed(w, h, params);
      const [x, y] = [w / 2, Math.min(h, 2 * by)];
      return [
        light(closed([0, by], [x, y], [x, h], [0, h - by]), 0.2),
        dark(closed([w, by], [x, y], [x, h], [w, h - by]), 0.2),
      ];
    },
  },
  shadedTriangle: {
    outline: (w, h) => closed([w / 2, 0], [w, h], [0, h]),
    on: (w, h) => [
      light(closed([w / 2, 0], [w / 2, (h * 2) / 3], [0, h]), 0.2),
      dark(closed([w / 2, 0], [w, h], [w / 2, (h * 2) / 3]), 0.2),
    ],
  },
  shadedPyramid: {
    outline: (w, h) => closed([w / 2, 0], [w, h * 0.7], [w / 2, h], [0, h * 0.7]),
    on: (w, h) => [
      light(closed([w / 2, 0], [w / 2, h], [0, h * 0.7]), 0.2),
      dark(closed([w / 2, 0], [w, h * 0.7], [w / 2, h]), 0.2),
    ],
  },
  parallelogram: {
    outline(w, h, params) {
      const x = lengthOf(params, 'dx', 20, w);
      return closed([x, 0], [w, 0], [w - x, h], [0, h]);
    },
  },
  barCallout: {
    outline(w, h, params) {
      const low = h - lengthOf(params, 'dy', 30, h);
      const x = Math.min(w, Math.max(0, params['dx'] ?? 100));
      const half = (h - low) * 0.35;
      return closed(
        [0, 0],
        [w, 0],
        [w, low],
        [Math.min(w, x + half), low],
        [x, h],
        [Math.max(0, x - half), low],
        [0, low],
      );
    },
    inside: (w, h, params) => ({
      x: 0,
      y: 0,
      width: w,
      height: h - lengthOf(params, 'dy', 30, h),
    }),
  },
  bannerSingleFold: {
    outline(w, h, params) {
      const { tip, back, down, notch } = fold(w, h, params);
      const [right, low, inner] = [w - back, h - down, w - 2 * back];
      return closed(
        [tip, 0],
        [right, 0],
        [right, down],
        [w, down],
        [w - notch, (down + h) / 2],
        [w, h],
        [inner, h],
        [inner, low],
        [tip, low],
        [0, low / 2],
      );
    },
    on(w, h, params) {
      const { back, down, notch } = fold(w, h, params);
      const [right, low, inner] = [w - back, h - down, w - 2 * back];
      return [
        dark(
          closed(
            [right, down],
            [w, down],
            [w - notch, (down + h) / 2],
            [w, h],
            [inner, h],
            [inner, low],
            [right, low],
          ),
          0.08,
        ),
        dark(closed([inner, low], [right, low], [inner, h]), 0.35),
      ];
    },
    inside(w, h, params) {
      const { tip, back, down } = fold(w, h, params);
      return { x: tip, y: 0, width: Math.max(0, w - tip - back), height: h - down };
    },
  },
  banner: {
    outline(w, h, params) {
      const { back, down, notch, low } = folds(w, h, params);
      return closed(
        [back, 0],
        [w - back, 0],
        [w - back, down],
        [w, down],
        [w - notch, (down + h) / 2],
        [w, h],
        [w - 2 * back, h],
        [w - 2 * back, low],
        [2 * back, low],
        [2 * back, h],
        [0, h],
        [notch, (down + h) / 2],
        [0, down],
        [back, down],
      );
    },
    on(w, h, params) {
      const { back, low } = folds(w, h, params);
      return [
        dark(closed([back, low], [2 * back, low], [2 * back, h]), 0.35),
        dark(closed([w - back, low], [w - 2 * back, low], [w - 2 * back, h]), 0.35),
      ];
    },
    inside(w, h, params) {
      const { back, low } = folds(w, h, params);
      return { x: back, y: 0, width: Math.max(0, w - 2 * back), height: low };
    },
  },
  circularCallout2: {
    isBare: true,
    outline: box,
    edge: (w, h) => {
      const { ball, x } = hung(w, h);
      return ellipse(x - ball / 2, 0, ball, ball);
    },
    on(w, h) {
      const { ball, small, pen, x } = hung(w, h);
      const [top, inner] = [h - 2 * small, ball - 2 * pen];
      return [
        { path: ellipse(x - ball / 2, 0, ball, ball), as: 'solid', pen: { exact: 0 } },
        {
          path: closed(
            [x - pen, ball - pen],
            [x + pen, ball - pen],
            [x + pen / 4, top],
            [x - pen / 4, top],
          ),
          as: 'solid',
        },
        { path: ellipse(x - inner / 2, pen, inner, inner), as: 'paper', pen: { exact: 0 } },
        { path: ellipse(x - small, top, 2 * small, 2 * small), as: 'paper' },
      ];
    },
    inside(w, h) {
      const { ball, x } = hung(w, h);
      return { x: x - ball / 2, y: 0, width: ball, height: ball };
    },
  },
  numberedEntryVert: {
    outline: box,
    on: (w, h, params) => {
      const y = lengthOf(params, 'dy', 25, h);
      return inks(open([0, y], [w, y]));
    },
  },
};
export const INFOGRAPHIC_FORMS: readonly (readonly [string, Form])[] = Object.entries(FORMS).map(
  ([name, form]) => [`mxgraph.infographic.${name}`, form] as const,
);
