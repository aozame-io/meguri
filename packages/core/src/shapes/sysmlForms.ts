/** Signs of SysML, and others that files ask for by name and the list does not offer. Drawn by us. */
import { box, corners, ink, inks, lengthOf, type Form, type Params, type Part } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, open, rounded, type Path } from './path';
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
/** The corner of a box where its name stands, with the lower right corner cut off. */
function headed(params: Params, w: number, h: number): Path {
  const wide = lengthOf(params, 'labelX', params['xSize'] ?? 90, w);
  const high = Math.min(20, h);
  const cutBy = Math.min(10, wide, high);
  return closed([0, 0], [wide, 0], [wide, high - cutBy], [wide - cutBy, high], [0, high]);
}
/** How far a port stands out of what it belongs to. */
const PORT = 10;
const roundBox = (x: number, y: number, w: number, h: number): Path => {
  const r = Math.min(PORT, w / 2, h / 2);
  return rounded(closed([x, y], [x + w, y], [x + w, y + h], [x, y + h]), r);
};
const boxAt = (x: number, y: number, w: number, h: number): Path =>
  closed([x, y], [x + w, y], [x + w, y + h], [x, y + h]);
/** An action, whose text keeps off its ports at the sides, which are half as wide as they are high. */
const action = (isLeft: boolean, isRight: boolean, as: Part['as'] = 'paper'): Form => {
  const sides = (w: number) => {
    const by = Math.min(PORT, w / 4);
    return { by, x: isLeft ? by : 0, wide: w - (isLeft ? by : 0) - (isRight ? by : 0) };
  };
  return {
    isBare: true,
    outline: box,
    on(w, h) {
      const { by, x, wide } = sides(w);
      const y = Math.max(0, h / 2 - PORT);
      const high = Math.min(h, 2 * PORT);
      return [
        { path: roundBox(x, 0, wide, h), as: 'paper' },
        ...(isLeft ? [{ path: boxAt(0, y, by, high), as }] : []),
        ...(isRight ? [{ path: boxAt(w - by, y, by, high), as }] : []),
      ];
    },
    inside(w, h) {
      const { x, wide } = sides(w);
      return { x, y: 0, width: wide, height: h };
    },
  };
};
/** A block with ports on its edge, at parts of the height. */
const ported = (left: readonly number[], right: readonly number[], hasHead = false): Form => ({
  isBare: true,
  outline: box,
  on(w, h, params) {
    const [from, to] = [left.length > 0 ? PORT : 0, w - (right.length > 0 ? PORT : 0)];
    const at = (x: number) => (y: number) => ({
      path: boxAt(x, h * y - PORT, 2 * PORT, 2 * PORT),
      as: 'paper' as const,
    });
    return [
      { path: boxAt(from, 0, Math.max(0, to - from), h), as: 'paper' },
      ...(hasHead
        ? inks(headed({ labelX: params['labelX'] ?? 40 }, to - from, h).map(besideBy(from)))
        : []),
      ...left.map(at(0)),
      ...right.map(at(w - 2 * PORT)),
    ];
  },
});
/** Where the port of an `itemFlow` stands by its number, and which way out is from there. */
const FLOWS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
function flowing(w: number, h: number, params: Params): Part[] {
  const [x, y] = FLOWS[params['flowDir'] ?? -1] ?? [0, 0];
  const body = boxAt(
    x < 0 ? PORT : 0,
    y < 0 ? PORT : 0,
    Math.max(0, w - PORT * Math.abs(x)),
    Math.max(0, h - PORT * Math.abs(y)),
  );
  // Without a side its ports are only inside
  if (x === 0 && y === 0) return [{ path: body, as: 'paper' }, ...inks(...flow(w, h, LEFT, RIGHT))];
  const middle = [w / 2 + x * (w / 2 - PORT), h / 2 + y * (h / 2 - PORT)] as const;
  const to = params['flowType'] === 1 ? -0.8 * PORT : 0.8 * PORT;
  const [a, b] = [
    [middle[0] - x * to, middle[1] - y * to],
    [middle[0] + x * to, middle[1] + y * to],
  ] as const;
  return [
    { path: body, as: 'paper' },
    { path: boxAt(middle[0] - PORT, middle[1] - PORT, 2 * PORT, 2 * PORT), as: 'paper' },
    ...((params['flowType'] ?? 0) === 0 ? [] : inks(...flow(1, 1, a, b))),
  ];
}

const SYSML: Readonly<Record<string, Form>> = {
  package: { outline: box, on: (w, h, params) => inks(headed(params, w, h)) },
  package2: {
    isBare: true,
    outline: box,
    on: (w, h, params) => [...inks(box(w, h)), { path: headed(params, w, h), as: 'paper' }],
  },
  paramDgm: {
    outline: (w, h) => roundBox(0, 0, w, h),
    on: (_, h) => [0.25, 0.75].flatMap((y) => inks(boxAt(0, h * y - PORT, 2 * PORT, 2 * PORT))),
  },
  port1: { outline: corners([0.05, 0], [0.95, 0], [0.95, 1], [0.05, 1]) },
  port2: { outline: corners([0.1, 0], [0.9, 0], [0.9, 1], [0.1, 1]) },
  isControl: action(true, true),
  isStream: action(true, true, 'solid'),
  objFlowL: action(true, false),
  objFlowR: action(false, true),
  callBehAct: {
    outline: (w, h) => roundBox(0, 0, w, h),
    on(w, h) {
      const [x, y] = [w - 20, h - 20];
      return inks(
        open([x, y - 10], [x, y + 10]),
        open([x - 10, y + 10], [x - 10, y], [x + 10, y], [x + 10, y + 10]),
      );
    },
  },
  actParamNode: ported([0.35, 0.65], [0.5], true),
  isActStream: ported([], [0.5], true),
  itemFlow: { isBare: true, outline: box, on: flowing },
  itemFlowLeft: ported([0.25, 0.5, 0.75], []),
  itemFlowRight: ported([], [0.25, 0.5, 0.75]),
  port: port([LEFT, RIGHT]),
  portBoth: port([LEFT, RIGHT], [RIGHT, LEFT]),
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
  accEvent: { outline: corners([0, 0], [1, 0], [1, 1], [0, 1], [0.3, 0.5]) },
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
/** The same step of a straight outline, further to the right. */
const besideBy =
  (by: number) =>
  (move: Path[number]): Path[number] =>
    move.by === 'close' || move.by === 'curve'
      ? move
      : { ...move, to: { ...move.to, x: move.to.x + by } };

export const SYSML_FORMS: readonly (readonly [string, Form])[] = [
  ...Object.entries(SYSML).map(([name, form]) => [`mxgraph.sysml.${name}`, form] as const),
  ...Object.entries(OTHERS),
];
