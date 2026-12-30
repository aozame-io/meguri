/** Signs of SysML, and others that files ask for by name and the list does not offer. Drawn by us. */
import { box, corners, ink, inks, lengthOf, type Form, type Part } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, open, type Path } from './path';
import { around, disc } from './turns';

/** An arrow with an open head from one side of a box to the other. */
const flow = (
  w: number,
  h: number,
  from: readonly [number, number],
  to: readonly [number, number],
): Path[] => {
  const [a, b] = [
    [from[0] * w, from[1] * h],
    [to[0] * w, to[1] * h],
  ] as const;
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [x, y] = [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
  const by = Math.min(far * 0.35, 6);
  return [
    open(a, b),
    open([b[0] - by * (x + y * 0.6), b[1] - by * (y - x * 0.6)], b, [
      b[0] - by * (x - y * 0.6),
      b[1] - by * (y + x * 0.6),
    ]),
  ];
};
const port = (
  ...ways: readonly (readonly [readonly [number, number], readonly [number, number]])[]
): Form => ({
  outline: box,
  on: (w, h) => inks(...ways.flatMap(([from, to]) => flow(w, h, from, to))),
});
const LEFT = [0.15, 0.5] as const;
const RIGHT = [0.85, 0.5] as const;
const cornered = (w: number, h: number): Part[] => {
  const by = Math.min(10, w / 3, h / 3);
  return inks(open([w * 0.6, 0], [w * 0.6, by * 1.5], [w * 0.6 - by, by * 2], [0, by * 2]));
};

const SYSML: Readonly<Record<string, Form>> = {
  package: {
    outline: (w, h) => {
      const [x, y] = [w * 0.4, Math.min(20, h * 0.25)];
      return closed([0, 0], [x, 0], [x, y], [w, y], [w, h], [0, h]);
    },
    on: (w, h) => {
      const y = Math.min(20, h * 0.25);
      return inks(open([0, y], [w * 0.4, y]));
    },
    inside: (w, h) => {
      const y = Math.min(20, h * 0.25);
      return { x: 0, y, width: w, height: h - y };
    },
  },
  package2: { outline: box, on: cornered },
  port: port([LEFT, RIGHT]),
  portBoth: port([LEFT, RIGHT], [RIGHT, LEFT]),
  itemFlow: { outline: box, on: (w, h) => inks(...flow(w, h, LEFT, RIGHT)) },
  itemFlowLeft: { outline: box, on: (w, h) => inks(...flow(w, h, RIGHT, LEFT)) },
  nestedPort: {
    outline: box,
    on: (w, h) => inks(closed([w / 4, h / 4], [w, h / 4], [w, (h * 3) / 4], [w / 4, (h * 3) / 4])),
  },
  paraEqual: {
    outline: box,
    on: (w, h) =>
      inks(
        open([w * 0.3, h * 0.4], [w * 0.7, h * 0.4]),
        open([w * 0.3, h * 0.6], [w * 0.7, h * 0.6]),
      ),
  },
  accEvent: { outline: corners([0, 0], [1, 0], [1, 1], [0, 1], [0.15, 0.5]) },
  sendSigAct: { outline: corners([0, 0], [0.85, 0], [1, 0.5], [0.85, 1], [0, 1]) },
  timeEvent: { outline: corners([0, 0], [1, 0], [0, 1], [1, 1]) },
  actFinal: {
    outline: disc,
    on: (w, h) => [{ path: ellipse(w / 4, h / 4, w / 2, h / 2), as: 'solid' }],
  },
  flowFinal: {
    outline: disc,
    on: (w, h) =>
      inks(
        open([w * 0.15, h * 0.15], [w * 0.85, h * 0.85]),
        open([w * 0.85, h * 0.15], [w * 0.15, h * 0.85]),
      ),
  },
  objFlowRight: { outline: box, on: (w, h) => inks(...flow(w, h, LEFT, RIGHT)) },
  cont: { outline: disc, on: (w, h) => inks(open([w * 0.2, h / 2], [w * 0.8, h / 2])) },
};

const OTHERS: Readonly<Record<string, Form>> = {
  halfCircle: {
    isBare: true,
    outline: box,
    on: (w, h) => inks([jump(0, 0), ...around([0, h / 2, w, h / 2], 0, 0.5)]),
  },
  plus: {
    outline: box,
    on: (w, h) => {
      const by = Math.min(w, h) * 0.3;
      return inks(
        open([w / 2 - by, h / 2], [w / 2 + by, h / 2]),
        open([w / 2, h / 2 - by], [w / 2, h / 2 + by]),
      );
    },
  },
  dimension: {
    isBare: true,
    outline: box,
    on: (w, h) => {
      const [y, by] = [h * 0.75, Math.min(8, w / 4)];
      return inks(
        open([0, 0], [0, h]),
        open([w, 0], [w, h]),
        open([0, y], [w, y]),
        open([by, y - by / 2], [0, y], [by, y + by / 2]),
        open([w - by, y - by / 2], [w, y], [w - by, y + by / 2]),
      );
    },
  },
  zigzag: {
    isBare: true,
    outline: box,
    on: (w, h) => {
      const count = Math.max(2, Math.round(w / Math.max(6, h)) * 2);
      return [
        ink(
          open(
            ...Array.from(
              { length: count + 1 },
              (_, i) => [(w * i) / count, i % 2 === 0 ? h : 0] as const,
            ),
          ),
        ),
      ];
    },
  },
  backbone: { isBare: true, outline: box, on: (w, h) => [ink(open([0, h / 2], [w, h / 2]))] },
  tie: {
    isBare: true,
    outline: box,
    on: (w, h) => [ink(h >= w ? open([w / 2, 0], [w / 2, h]) : open([0, h / 2], [w, h / 2]))],
  },
  wire: { isBare: true, outline: box, on: (w, h) => [ink(open([0, h / 2], [w, h / 2]))] },
  curlyBrace: {
    isBare: true,
    outline: box,
    on: (w, h) => {
      const x = w / 2;
      return inks([
        jump(w, 0),
        curve(x, 0, x, 0, x, Math.min(h / 4, w / 2)),
        line(x, h / 2 - Math.min(h / 4, w / 2)),
        curve(x, h / 2, x, h / 2, 0, h / 2),
        curve(x, h / 2, x, h / 2, x, h / 2 + Math.min(h / 4, w / 2)),
        line(x, h - Math.min(h / 4, w / 2)),
        curve(x, h, x, h, w, h),
      ]);
    },
  },
  isoCube2: {
    outline(w, h, params) {
      const by = lengthOf(params, 'size', Math.min(h / 4, w / 3.5), h / 2);
      return [
        jump(w / 2, 0),
        line(w, by),
        line(w, h - by),
        line(w / 2, h),
        line(0, h - by),
        line(0, by),
        CLOSE,
      ];
    },
    on(w, h, params) {
      const by = lengthOf(params, 'size', Math.min(h / 4, w / 3.5), h / 2);
      return [
        { path: closed([w / 2, 2 * by], [w, by], [w, h - by], [w / 2, h]), as: 'shade' },
        ...inks(open([0, by], [w / 2, 2 * by], [w, by]), open([w / 2, 2 * by], [w / 2, h])),
      ];
    },
  },
};
export const SYSML_FORMS: readonly (readonly [string, Form])[] = [
  ...Object.entries(SYSML).map(([name, form]) => [`mxgraph.sysml.${name}`, form] as const),
  ...Object.entries(OTHERS),
];
