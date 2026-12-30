/** Shapes of the list that are another form of the files, some of them with a look of their own. */
import type { Size } from '../canvas/view';
import type { Look, TextLook } from '../model';
import type { Params } from '../shapes/form';
import { SIGN_SHAPES } from './signShapes';

type More = {
  /** The name of the form in the files. */
  readonly form: string;
  readonly size?: Size;
  readonly params?: Params;
  readonly look?: Partial<Look>;
  readonly textLook?: Partial<TextLook>;
};
const of = (form: string, width: number, height: number, rest: Omit<More, 'form'> = {}): More => ({
  form,
  size: { width, height },
  ...rest,
});
const sign = (name: string, width = 80, height = 80): More =>
  of(`mxgraph.basic.${name}`, width, height);
const step = (name: string, width = 120, height = 60): More =>
  of(`mxgraph.flowchart.${name}`, width, height);
const arrow = (name: string, width: number, height: number, params: Params): More =>
  of(`mxgraph.arrows2.${name}`, width, height, { params });

const BLACK: Partial<Look> = { fill: '#000000' };
/** Too small or too dark to write on. */
const BELOW: Partial<TextLook> = { beside: { x: 0, y: 1 }, valign: 'top' };
/** Signs with room for their text in them. */
const ROOMY: ReadonlySet<string> = new Set(['planRoom', 'leanProcess', 'leanFactory']);
const FROM_LEFT: Partial<TextLook> = { align: 'left' };

export const MORE_SHAPES: Readonly<Record<string, More>> = {
  // Its text stands above it, and what is behind it is seen
  chart: of('chart', 360, 240, {
    look: { fill: undefined, stroke: undefined },
    textLook: { valign: 'top', bold: true },
  }),
  // Too small, or with too much on them, to write on
  ...Object.fromEntries(
    SIGN_SHAPES.map(([shape, form, width, height]) => [
      shape,
      of(`mxgraph.${form}`, width, height, { textLook: ROOMY.has(shape) ? {} : BELOW }),
    ]),
  ),
  // Figures and signs
  pentagon: sign('pentagon'),
  octagon: sign('octagon2'),
  starOfFour: sign('4_point_star_2'),
  starOfSix: sign('6_point_star'),
  starOfEight: sign('8_point_star'),
  heart: sign('heart'),
  sun: sign('sun'),
  moon: sign('moon', 60, 80),
  smiley: sign('smiley'),
  flash: sign('flash', 60, 80),
  drop: sign('drop', 60, 80),
  cone: sign('cone2', 60, 80),
  tick: sign('tick'),
  crossedOut: sign('x'),
  forbidden: sign('no_symbol'),
  donut: { ...sign('donut'), params: { dx: 25 } },
  pie: { ...sign('pie'), params: { startAngle: 0.2, endAngle: 0.9 } },
  arc: { ...sign('arc'), params: { startAngle: 0.3, endAngle: 0.1 } },
  partOfRing: {
    ...sign('partConcEllipse'),
    params: { startAngle: 0.25, endAngle: 0.1, arcWidth: 0.5 },
  },
  wave: { ...sign('wave2', 120, 60), params: { dy: 0.3 } },
  isoCube: of('isoCube', 90, 100, { params: { isoAngle: 15 } }),
  isoSquare: of('isoRectangle', 120, 70),
  lineEllipse: of('lineEllipse', 80, 80),
  orGate: of('or', 60, 80),
  xorGate: of('xor', 60, 80),
  pinched: of('switch', 60, 60, { textLook: BELOW }),
  crossbar: of('crossbar', 120, 20, { textLook: BELOW }),
  // Of flowcharts
  annotation: { ...step('annotation_1', 100, 60), textLook: FROM_LEFT },
  annotationWithLine: step('annotation_2', 50, 80),
  directData: step('direct_data', 100, 60),
  sequentialData: step('sequential_data', 80, 80),
  extract: step('extract_or_measurement', 80, 60),
  merge: step('merge_or_storage', 80, 60),
  parallelMode: step('parallel_mode', 100, 40),
  transfer: step('transfer', 100, 60),
  // Of entities and how they belong together
  erEntity: of('rectangle', 100, 40),
  erWeakEntity: of('rectangle', 100, 40, { params: { double: 1 } }),
  erAssociation: of('associativeEntity', 100, 40),
  erRelation: of('rhombus', 120, 60),
  erWeakRelation: of('rhombus', 120, 60, { params: { double: 1 } }),
  erAttribute: of('ellipse', 100, 40),
  erKeyAttribute: of('ellipse', 100, 40, { textLook: { underline: true } }),
  erDerivedAttribute: of('ellipse', 100, 40, { look: { dash: [3, 3] } }),
  erManyAttribute: of('doubleEllipse', 100, 40),
  // Of UML
  umlObject: of('rectangle', 120, 60, { textLook: { underline: true } }),
  umlState: of('umlState', 120, 40, { look: { rounded: true } }),
  umlStart: of('startState', 30, 30, { look: BLACK, textLook: BELOW }),
  umlEnd: of('endState', 30, 30, { look: BLACK, textLook: BELOW }),
  umlFork: of('rectangle', 120, 6, { look: BLACK, textLook: BELOW }),
  umlActivation: of('rectangle', 10, 80, { textLook: BELOW }),
  umlProvided: of('lollipop', 20, 40, { textLook: BELOW }),
  umlRequired: of('requiredInterface', 20, 40, { textLook: BELOW }),
  umlAssembly: of('providedRequiredInterface', 30, 30, { textLook: BELOW }),
  // Arrows
  slimArrow: arrow('arrow', 100, 60, { dy: 0.6, dx: 40, notch: 0 }),
  notchedArrow: arrow('arrow', 100, 60, { dy: 0.6, dx: 40, notch: 15 }),
  bendArrow: arrow('bendArrow', 100, 80, { dy: 15, dx: 38, arrowHead: 55 }),
  uTurnArrow: arrow('uTurnArrow', 100, 100, { dy: 11, dx2: 25, arrowHead: 43 }),
  arrowOfThree: arrow('triadArrow', 100, 70, { dy: 10, dx: 20, arrowHead: 40 }),
  arrowOfFour: arrow('quadArrow', 100, 100, { dy: 10, dx: 20, arrowHead: 40 }),
};
/** The name in the list of a form that has only one there, by its name in the files. */
const NAMES = new Map(
  Object.entries(MORE_SHAPES)
    .toReversed()
    .map(([name, { form }]) => [form, name]),
);
export const offeredName = (form: string): string => NAMES.get(form) ?? form;
