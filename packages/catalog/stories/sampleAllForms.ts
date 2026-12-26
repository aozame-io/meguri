/** Every form there is, side by side, and those of BPMN with the signs that they can have. */
import { readDiagram, type Diagram } from 'meguri/preact';

import { FORM_NAMES } from './formNames';

type Params = Readonly<Record<string, number>>;
type Drawn = readonly [shape: string, params?: Params | undefined];
const from = (first: number, last: number): number[] =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i);

/** The numbers stand for the words that `core/src/shapes/bpmnWords.ts` lists. */
const [CATCHING, THROWING] = [4, 7];
const BPMN: readonly Drawn[] = [
  ...from(1, 8).map((outline): Drawn => ['bpmnEvent', { outline }]),
  ...from(2, 13).map((symbol): Drawn => ['bpmnEvent', { outline: CATCHING, symbol }]),
  ...from(2, 13).map((symbol): Drawn => ['bpmnEvent', { outline: THROWING, symbol }]),
  ...from(1, 7).map((taskMarker): Drawn => ['bpmnTask', { rectStyle: 1, taskMarker }]),
  ...from(1, 3).map((bpmnShapeType): Drawn => ['bpmnTask', { rectStyle: 1, bpmnShapeType }]),
  ...[
    'isLoopStandard',
    'isLoopMultiParallel',
    'isLoopMultiSeq',
    'isLoopSub',
    'isLoopComp',
    'isAdHoc',
  ].map((foot): Drawn => ['bpmnTask', { [foot]: 1 }]),
  ...from(1, 3).map((gwType): Drawn => ['bpmnGateway', { gwType }]),
  ['bpmnGateway', { outline: CATCHING, symbol: 11 }],
  ['bpmnData', { bpmnTransferType: 1 }],
  ['bpmnData', { bpmnTransferType: 2, isCollection: 1 }],
  ['bpmnConversation', { bpmnConversationType: 1 }],
  ['rectangle', { double: 1 }],
  ['rhombus', { double: 1 }],
];
const ACROSS = 17;
const [WIDE, HIGH] = [48, 36];
/** The heads of these arrows are made for larger ones. */
const paramsOf = (name: string): Params | undefined => {
  if (/arrows2\.(?:arrow|twoWay)/u.test(name)) return { dx: 14 };
  return name.includes('arrows2') ? { dx: 8, dy: 4, arrowHead: 18 } : undefined;
};
const named = FORM_NAMES.map((name): Drawn => [name, paramsOf(name)]);
const things = [...named, ...BPMN].map(([shape, params], i) => ({
  kind: 'shape',
  id: `f${String(i)}`,
  parent: 'layer',
  shape,
  box: [(i % ACROSS) * (WIDE + 12), Math.floor(i / ACROSS) * (HIGH + 12), WIDE, HIGH],
  params: params ?? {},
  look: { fill: '#dae8fc', stroke: '#6c8ebf' },
}));
export const allForms: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [{ id: 'forms', name: 'Forms', things: [{ kind: 'layer', id: 'layer' }, ...things] }],
  }),
);
