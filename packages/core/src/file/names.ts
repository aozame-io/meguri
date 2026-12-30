/** The names of forms in `.drawio` files, and the style that a new thing of each form gets there. */
import { CORNER_RADII, CORNER_SMOOTH } from '../shapes/form';
import { CORNER_COUNT, INNER, pointsFor, POINTS } from '../shapes/rays';
import { CLOUD_STYLES, cloudColor, cloudFor } from './cloudNames';
import { deviceFor, NETWORK_STYLES } from './networkNames';
import { NAME, parseStyle, type StyleMap } from './style';

const WRAPS = 'whiteSpace=wrap;html=1;';
/** With its text under it. */
const BELOW =
  'verticalLabelPosition=bottom;verticalAlign=top;labelBackgroundColor=none;outlineConnect=0;';
const named = (shape: string, rest = ''): string => `shape=${shape};${WRAPS}${rest}`;

const POLYGON = 'mxgraph.basic.polygon';

/** Our name → the style of a new one, as draw.io reads it. */
const STYLES: Readonly<Record<string, string>> = {
  rectangle: `rounded=0;${WRAPS}`,
  ellipse: `ellipse;${WRAPS}`,
  rhombus: `rhombus;${WRAPS}`,
  triangle: `triangle;${WRAPS}`,
  doubleEllipse: named('doubleEllipse', 'perimeter=ellipsePerimeter;'),
  hexagon: named('hexagon', 'perimeter=hexagonPerimeter2;fixedSize=1;size=20;'),
  parallelogram: named('parallelogram', 'perimeter=parallelogramPerimeter;fixedSize=1;size=20;'),
  trapezoid: named('trapezoid', 'perimeter=trapezoidPerimeter;fixedSize=1;size=20;'),
  step: named('step', 'perimeter=stepPerimeter;fixedSize=1;size=20;'),
  cylinder: named('cylinder3', 'boundedLbl=1;backgroundOutline=1;size=15;'),
  cloud: named('cloud', 'perimeter=ellipsePerimeter;'),
  document: named('document', 'boundedLbl=1;'),
  process: named('process', 'backgroundOutline=1;size=0.1;'),
  internalStorage: named('internalStorage', 'backgroundOutline=1;'),
  dataStorage: named('dataStorage', 'fixedSize=1;size=20;'),
  manualInput: named('manualInput', 'size=20;'),
  offPageConnector: named('offPageConnector', 'size=0.25;'),
  delay: named('delay'),
  tape: named('tape', 'size=0.2;'),
  note: named('note', 'backgroundOutline=1;darkOpacity=0.05;size=20;'),
  card: named('card', 'size=20;'),
  cube: named(
    'cube',
    'boundedLbl=1;backgroundOutline=1;darkOpacity=0.05;darkOpacity2=0.1;size=20;',
  ),
  terminator: named('mxgraph.flowchart.terminator'),
  multiDocument: named('mxgraph.flowchart.multi-document'),
  manualOperation: named('mxgraph.flowchart.manual_operation'),
  display: named('display'),
  loopLimit: named('loopLimit', 'size=20;'),
  orEllipse: named('orEllipse', 'perimeter=ellipsePerimeter;backgroundOutline=1;'),
  sumEllipse: named('sumEllipse', 'perimeter=ellipsePerimeter;backgroundOutline=1;'),
  sortShape: named('sortShape', 'perimeter=rhombusPerimeter;'),
  star: named('mxgraph.basic.star'),
  polygon: named(POLYGON, `${POINTS}=${pointsFor({})};${CORNER_COUNT}=6;`),
  singleArrow: named('singleArrow', 'arrowWidth=0.4;arrowSize=0.4;'),
  doubleArrow: named('doubleArrow', 'arrowWidth=0.4;arrowSize=0.3;'),
  module: named('module', 'jettyWidth=20;jettyHeight=10;'),
  folder: named('folder', 'tabWidth=40;tabHeight=14;tabPosition=left;'),
  umlFrame: named('umlFrame', 'width=60;height=30;pointerEvents=0;'),
  umlLifeline: named(
    'umlLifeline',
    'perimeter=lifelinePerimeter;container=0;collapsible=0;recursiveResize=0;outlineConnect=0;size=40;',
  ),
  umlControl: named('umlControl', 'perimeter=ellipsePerimeter;'),
  umlEntity: named('umlEntity', 'perimeter=ellipsePerimeter;'),
  bpmnEvent: named(
    'mxgraph.bpmn.event',
    `${BELOW}perimeter=ellipsePerimeter;outline=standard;symbol=general;`,
  ),
  bpmnTask: named('mxgraph.bpmn.task2', 'rectStyle=rounded;size=10;taskMarker=abstract;'),
  bpmnGateway: named(
    'mxgraph.bpmn.gateway2',
    `${BELOW}perimeter=rhombusPerimeter;outline=none;symbol=none;`,
  ),
  bpmnData: named('mxgraph.bpmn.data2', `${BELOW}size=15;`),
  bpmnConversation: named(
    'mxgraph.bpmn.conversation2',
    `${BELOW}perimeter=hexagonPerimeter2;size=15;`,
  ),
  ...NETWORK_STYLES,
  ...CLOUD_STYLES,
  callout: named('callout', 'perimeter=calloutPerimeter;size=20;position=0.5;base=20;'),
  person: 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;',
  text: `text;strokeColor=none;fillColor=none;align=center;verticalAlign=middle;${WRAPS}`,
  line: 'line;strokeWidth=2;html=1;',
  image: 'shape=image;html=1;verticalLabelPosition=bottom;verticalAlign=top;',
  group: 'group;',
  swimlane: `swimlane;${WRAPS}`,
  table:
    'shape=table;startSize=0;container=1;collapsible=0;childLayout=tableLayout;tableRender=collapsed;',
  tableRow:
    'shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;strokeColor=inherit;collapsible=0;dropTarget=0;fillColor=none;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;',
  partialRectangle: `shape=partialRectangle;${WRAPS}connectable=0;strokeColor=inherit;overflow=hidden;fillColor=none;pointerEvents=1;`,
};
export const LINE_STYLE =
  'edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;';

export const styleOfNew = (shape: string): string =>
  Object.hasOwn(STYLES, shape) ? (STYLES[shape] ?? '') : named(shape);

/** Other names in the files for a form of ours. */
const SAME: Readonly<Record<string, string>> = {
  cylinder2: 'cylinder',
  cylinder3: 'cylinder',
  datastore: 'cylinder',
  note2: 'note',
  process2: 'process',
  umlActor: 'person',
  actor: 'person',
  label: 'rectangle',
  icon: 'image',
  rect2: 'rectangle',
  ext: 'rectangle',
  rect: 'rectangle',
  edgeLabel: 'text',
  'mxgraph.basic.rect': 'rectangle',
  'mxgraph.archimate3.application': 'rectangle',
  'mxgraph.archimate3.service': 'ellipse',
  'mxgraph.archimate3.actor': 'person',
  'mxgraph.er.has': 'rhombus',
  'mxgraph.er.entity': 'rectangle',
  'mxgraph.pid2inst.discInst': 'ellipse',
  'mxgraph.mockup.markup.line': 'line',
  'mxgraph.lean_mapping.schedule': 'rectangle',
  component: 'module',
  'mxgraph.basic.star': 'star',
  'mxgraph.bpmn.event': 'bpmnEvent',
  'mxgraph.bpmn.task': 'bpmnTask',
  'mxgraph.bpmn.task2': 'bpmnTask',
  'mxgraph.bpmn.gateway2': 'bpmnGateway',
  'mxgraph.bpmn.data': 'bpmnData',
  'mxgraph.bpmn.data2': 'bpmnData',
  'mxgraph.bpmn.conversation': 'bpmnConversation',
  'mxgraph.bpmn.conversation2': 'bpmnConversation',
};
/** The signs of the flowchart library of draw.io, after `mxgraph.flowchart.`. */
const FLOWCHART: Readonly<Record<string, string>> = {
  card: 'card',
  collate: 'collate',
  data: 'parallelogram',
  database: 'cylinder',
  decision: 'rhombus',
  delay: 'delay',
  display: 'display',
  document: 'document',
  internal_storage: 'internalStorage',
  loop_limit: 'loopLimit',
  manual_input: 'manualInput',
  manual_operation: 'manualOperation',
  'multi-document': 'multiDocument',
  'off-page_reference': 'offPageConnector',
  'on-page_reference': 'ellipse',
  or: 'orEllipse',
  paper_tape: 'tape',
  predefined_process: 'process',
  preparation: 'hexagon',
  process: 'rectangle',
  sort: 'sortShape',
  start_1: 'ellipse',
  start_2: 'ellipse',
  stored_data: 'dataStorage',
  summing_function: 'sumEllipse',
  terminator: 'terminator',
};
const FLOWCHART_NAMES = 'mxgraph.flowchart.';

/** Machines and stores that stand on the ground of a drawing seen from above a corner. Its arrows lie there. */
const ON_GROUND = 'mxgraph.aws3d.';
const FLAT = /\.(?:arrow|dashed|flat|spot)[^.]*$/u;

export function shapeOf(style: StyleMap): string {
  const name = style.get('shape') ?? style.get(NAME) ?? 'rectangle';
  // Of older files: one name for events and gateways, told apart by their edge
  if (name === 'mxgraph.bpmn.shape')
    return style.get('perimeter') === 'rhombusPerimeter' ? 'bpmnGateway' : 'bpmnEvent';
  // One that was drawn elsewhere has only its points
  if (name === POLYGON) return style.has(CORNER_COUNT) ? 'polygon' : name;
  if (name.startsWith(FLOWCHART_NAMES)) {
    const sign = name.slice(FLOWCHART_NAMES.length);
    return Object.hasOwn(FLOWCHART, sign) ? (FLOWCHART[sign] ?? name) : name;
  }
  if (name.startsWith(ON_GROUND) && !FLAT.test(name)) return 'mxgraph.infographic.shadedCube';
  const drawn = deviceFor(name, style) ?? cloudFor(name, style);
  return drawn ?? (Object.hasOwn(SAME, name) ? (SAME[name] ?? name) : name);
}

/** What the name of a style before the keys stands for. */
const DEFAULTS: Readonly<Record<string, StyleMap>> = Object.fromEntries(
  Object.entries({
    text: 'fillColor=none;strokeColor=none;align=left;verticalAlign=top;',
    edgeLabel: 'fillColor=none;strokeColor=none;fontSize=11;labelBackgroundColor=default;',
    group: 'fillColor=none;strokeColor=none;verticalAlign=top;',
    swimlane: 'fontStyle=1;startSize=23;',
    line: 'strokeWidth=4;verticalAlign=top;verticalLabelPosition=bottom;labelBackgroundColor=default;',
    image: 'fillColor=none;strokeColor=none;verticalAlign=top;verticalLabelPosition=bottom;',
    icon: 'fillColor=none;strokeColor=none;verticalAlign=top;verticalLabelPosition=bottom;',
    label: 'align=left;fontStyle=1;rounded=1;spacingLeft=52;imageWidth=42;imageHeight=42;',
  }).map(([name, style]) => [name, parseStyle(style)]),
);

/** Looks a key up: in the style, then in what the name before it stands for. */
export function lookup(style: StyleMap): (key: string) => string | undefined {
  const name = style.get(NAME) ?? (style.get('shape') === 'image' ? 'image' : '');
  const standard = Object.hasOwn(DEFAULTS, name) ? DEFAULTS[name] : undefined;
  return (key) => cloudColor(style, key) ?? style.get(key) ?? standard?.get(key);
}

/** The numbers of a form that its drawing goes by, under the same names as in the files. */
export const PARAMS = [
  'size',
  'arcSize',
  'absoluteArcSize',
  ...CORNER_RADII,
  CORNER_SMOOTH,
  CORNER_COUNT,
  INNER,
  'position',
  'position2',
  'base',
  'dx',
  'dy',
  'startSize',
  'startAngle',
  'isoAngle',
  'endAngle',
  'arcWidth',
  'notch',
  'arrowHead',
  'double',
  'perimeterSpacing',
  'wallThickness',
  'dx1',
  'dx2',
  'dx3',
  'dx4',
  'dy1',
  'dy2',
  'dy3',
  'dy4',
  'dy5',
  'dy6',
  'notch1',
  'notch2',
  'labelX',
  'xSize',
  'negating',
  'labelInHeader',
  'glass',
  'swimlaneLine',
  'arrowWidth',
  'arrowSize',
  'tabWidth',
  'tabHeight',
  'jettyWidth',
  'jettyHeight',
  'width',
  'height',
  // Of tables and their cells: which lines are drawn, and how far a merged cell reaches
  'rowLines',
  'columnLines',
  'top',
  'right',
  'bottom',
  'left',
  'rowspan',
  'colspan',
  // Of BPMN: what is said at the foot of a task
  'isLoopStandard',
  'isLoopMultiParallel',
  'isLoopMultiSeq',
  'isLoopSub',
  'isLoopComp',
  'isAdHoc',
  'isCollection',
] as const;
/** `1` when `size` is a length, and else it is a part of the width or height. */
export const FIXED = 'fixedSize';
/** Which way the form points, as quarter turns from the one it is drawn in. */
export const TURNS: readonly string[] = ['east', 'south', 'west', 'north'];
