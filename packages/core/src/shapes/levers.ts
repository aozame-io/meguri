/**
 * What can be pulled on a form: the number behind it, and where on the form it is seen. Each stands on a straight way, so
 * that the number follows from how far along it is. The forms have the same numbers, with the same limits.
 */
import type { Box, Point } from '../canvas/geometry';
import type { Shape } from '../model';
import { isRectangle } from './corners';
import { hasOwnRadii } from './form';
import { canRound, radiusOf } from './forms';
import { isLane, ON_SIDE, paramsOf, titleOf } from './lanes';
import { cutting, length, part, track, type Lever, type Levers, type Sized } from './lever';
import { drawnSize } from './place';
import { headOf } from './umlForms';

const side =
  (standard: number, fixed: number, most?: number): Levers =>
  (w, _, params) => [cutting(params, w, [standard, fixed, most], track(0, 0, 1, 0))];
/** A corner that is folded or cut away: on the upper edge, from the left or from the right. */
const fold =
  (standard: number, isLeft: boolean, most?: (w: number, h: number) => number): Levers =>
  (w, h, params) => [
    length(
      params,
      'size',
      [standard, most?.(w, h) ?? Math.min(w, h)],
      isLeft ? track(0, 0, 1, 0) : track(w, 0, -1, 0),
    ),
  ];
/** Waves and tips at the foot, as a part of the height. */
const foot =
  (standard: number, by: number, x: number): Levers =>
  (w, h, params) => [part(params, 'size', { side: h, standard }, track(w * x, h, 0, -by))];

/** The numbers of the broad arrows of one shaft: how thick that is, and how long the head. */
const arrow =
  (most: number): Levers =>
  (w, h, params) => [
    part(params, 'arrowWidth', { side: h, standard: 0.3 }, track(w / 2, h / 2, 0, -0.5)),
    part(
      params,
      'arrowSize',
      { side: w, standard: 0.2, most },
      most === 1 ? track(w, 0, -1, 0) : track(0, 0, 1, 0),
    ),
  ];
const cross: Levers = (w, h, params) => {
  const short = Math.min(w, h);
  const head = length(params, 'dx', [20, short / 2], track(w / 2, 0, 0, 1));
  const wide = length(params, 'arrowHead', [40, short], track(w / 2, head.value, 0.5, 0));
  return [
    head,
    wide,
    length(
      params,
      'dy',
      [10, Math.min(wide.value / 2, short)],
      track(w / 2, (head.value + h / 2) / 2, -1, 0),
    ),
  ];
};
const title: Levers = (w, h, params) => {
  const isAside = params[ON_SIDE] === 1;
  const [most, on] = isAside
    ? ([w, track(0, h / 2, 1, 0)] as const)
    : ([h, track(w / 2, 0, 0, 1)] as const);
  return [
    {
      name: 'startSize',
      value: titleOf(w, h, params),
      most,
      unit: 'px',
      ...on,
    },
  ];
};

const OF: Readonly<Record<string, Levers>> = {
  hexagon: side(0.25, 20),
  parallelogram: side(0.2, 20, 1),
  trapezoid: side(0.2, 20),
  step: (w, _, params) => [cutting(params, w, [0.2, 20, 1], track(w, 0, -1, 0))],
  display: side(0.25, 20),
  process: (w, h, params) => [cutting(params, w, [0.1, 20], track(0, h / 2, 1, 0))],
  dataStorage: side(0.1, 20, 1),
  // Where the lid is lowest
  cylinder: (w, h, params) => [length(params, 'size', [15, h / 2], track(w / 2, 0, 0, 2))],
  cube: (w, h, params) => [length(params, 'size', [20, Math.min(w, h)], track(0, 0, 1, 1))],
  note: fold(30, false),
  bpmnData: fold(15, false),
  card: fold(30, true),
  loopLimit: fold(20, true, (w, h) => Math.min(w / 2, h)),
  bpmnConversation: fold(15, true, (w) => w / 2),
  document: foot(0.3, 0.5, 0.5),
  tape: foot(0.4, 0.5, 0.5),
  offPageConnector: foot(0.375, 1, 1),
  manualInput: (_, h, params) => [length(params, 'size', [30, h], track(0, 0, 0, 1))],
  cross(w, h, params) {
    const short = Math.min(w, h);
    return [part(params, 'size', { side: short, standard: 0.2 }, track(w / 2, 0, 0.5, 0))];
  },
  corner: (w, h, params) => [
    length(params, 'dx', [20, w], track(0, h, 1, 0)),
    length(params, 'dy', [20, h], track(w, 0, 0, 1)),
  ],
  tee: (w, h, params) => [
    length(params, 'dx', [20, w], track(w / 2, h, 0.5, 0)),
    length(params, 'dy', [20, h], track(w, 0, 0, 1)),
  ],
  internalStorage: (w, h, params) => [
    length(params, 'dx', [20, w], track(0, 0, 1, 0)),
    length(params, 'dy', [20, h], track(0, 0, 0, 1)),
  ],
  curlyBracket: (w, h, params) => [
    part(params, 'size', { side: w, standard: 0.5 }, track(0, h / 4, 1, 0)),
  ],
  singleArrow: arrow(1),
  doubleArrow: arrow(0.5),
  callout(w, h, params) {
    const high = length(params, 'size', [30, h], track(w, h, 0, -1));
    const at = part(params, 'position', { side: w, standard: 0.5 }, track(0, h - high.value, 1, 0));
    const from = at.value * w;
    return [
      high,
      at,
      part(params, 'position2', { side: w, standard: 0.5 }, track(0, h, 1, 0)),
      length(params, 'base', [20, w - from], track(from, h - high.value, 1, 0)),
    ];
  },
  swimlane: title,
  table: title,
  folder(w, h, params) {
    const high = length(params, 'tabHeight', [20, h], track(w / 2, 0, 0, 1));
    const wide = [60, w] as const;
    return [
      high,
      params['tabOnRight'] === 1
        ? length(params, 'tabWidth', wide, track(w, high.value / 2, -1, 0))
        : length(params, 'tabWidth', wide, track(0, high.value / 2, 1, 0)),
    ];
  },
  module(w, h, params) {
    const high = length(params, 'jettyHeight', [10, h / 4], track(0, 0, 0, 2));
    return [high, length(params, 'jettyWidth', [20, w], track(0, high.value * 1.5, 1, 0))];
  },
  umlFrame(w, h, params) {
    const wide = length(params, 'width', [60, w], track(0, 0, 1, 0));
    return [wide, length(params, 'height', [30, h], track(wide.value / 2, 0, 0, 1))];
  },
  umlLifeline: (w, h, params) => [
    { name: 'size', value: headOf(h, params), most: h, unit: 'px', ...track(w / 2, 0, 0, 1) },
  ],
  'mxgraph.arrows2.arrow'(w, h, params) {
    const head = length(params, 'dx', [40, w], track(w, 0, -1, 0));
    return [
      head,
      part(params, 'dy', { side: h, standard: 0.6 }, track((w - head.value) / 2, 0, 0, 0.5)),
      length(params, 'notch', [0, w], track(0, h / 2, 1, 0)),
    ];
  },
  'mxgraph.arrows2.twoWayArrow': (w, h, params) => [
    length(params, 'dx', [35, w / 2], track(0, 0, 1, 0)),
    part(params, 'dy', { side: h, standard: 0.6 }, track(w / 2, 0, 0, 0.5)),
  ],
  'mxgraph.arrows2.bendArrow'(w, h, params) {
    const long = length(params, 'dx', [38, w], track(w, 0, -1, 0));
    const neck = w - long.value;
    const wide = length(params, 'arrowHead', [55, h], track(neck, 0, 0, 1));
    return [
      long,
      wide,
      length(params, 'dy', [15, wide.value / 2], track(neck / 2, wide.value / 2, 0, -1)),
    ];
  },
  'mxgraph.arrows2.uTurnArrow'(w, h, params) {
    const wide = Math.min(params['arrowHead'] ?? 43, h);
    const half = length(params, 'dy', [11, wide / 2], track(w, h, 0, -2));
    // Where the bow ends and the head begins
    const neck = Math.min((h - wide / 2 + half.value) / 2, w);
    return [
      length(params, 'dx2', [25, w - neck], track(neck, wide / 2, 1, 0)),
      length(params, 'arrowHead', [43, h], track(neck, 0, 0, 1)),
      half,
    ];
  },
  'mxgraph.arrows2.quadArrow': cross,
  'mxgraph.arrows2.triadArrow': cross,
  'mxgraph.basic.octagon2': (w, h, params) => [
    length(params, 'dx', [15, Math.min(w, h) / 2], track(0, 0, 1, 0)),
  ],
  'mxgraph.basic.donut': (w, h, params) => [
    length(params, 'dx', [25, Math.min(w, h) / 2], track(0, h / 2, 1, 0)),
  ],
  'mxgraph.basic.wave2': (_, h, params) => [
    part(params, 'dy', { side: h, standard: 0.3 }, track(0, 0, 0, 0.5)),
  ],
};

/** How round the corners are, where one number says it for all of them. */
function rounding(shape: Shape, [w, h, params]: Sized): readonly Lever[] {
  if (!shape.look.rounded || !canRound(shape.shape) || isLane(shape)) return [];
  if (shape.shape === 'image' || (hasOwnRadii(params) && isRectangle(shape))) return [];
  const most = Math.min(w, h) / 2;
  return [
    {
      name: 'arcSize',
      value: radiusOf(w, h, params),
      most,
      unit: 'px',
      // On the lower edge: on the upper one other forms have what is theirs
      ...track(0, h, 1, 0),
    },
  ];
}

/** What can be pulled on a shape of that size, in the order that Tab would go. */
export function leversOf(shape: Shape, box: Box): readonly Lever[] {
  const sized: Sized = [...drawnSize(shape, box), paramsOf(shape)];
  const own = Object.hasOwn(OF, shape.shape) ? OF[shape.shape] : undefined;
  if (shape.way !== undefined || shape.collapsed || sized[0] <= 0 || sized[1] <= 0) return [];
  return [...(own?.(...sized) ?? []), ...rounding(shape, sized)];
}

/** Where it stands on the form with this number. */
export const leverSpot = ({ from, way }: Lever, value: number): Point => ({
  x: from.x + way.x * value,
  y: from.y + way.y * value,
});

/** The shape with another number there. What is not in the reach of the lever is held at its end. */
export function pulledTo(shape: Shape, { name, most }: Lever, value: number): Shape {
  const sound = Math.min(most, Math.max(0, value));
  // Files have twice the radius, when it is a length
  const change =
    name === 'arcSize' ? { absoluteArcSize: 1, arcSize: 2 * sound } : { [name]: sound };
  return { ...shape, params: { ...shape.params, ...change } };
}
