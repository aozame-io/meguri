/** Reads what the style of a cell says by itself, whatever else there is to the cell. */
import { isFilled } from '../body';
import { SQUARELY } from '../lines/levels';
import { LOOK, TEXT_LOOK, type Look, type Shape, type TextLook } from '../model';
import { hasWords, numbersOf } from '../shapes/bpmnWords';
import { LINE_DOWN } from '../shapes/fileForms';
import { CELL_LINES } from '../shapes/tables';
import { TAB_ON_RIGHT } from '../shapes/umlForms';
import { bodyOf, headsOf } from './bodies';
import { borderOf } from './borders';
import type { CellText } from './cellText';
import { chartOf } from './charts';
import { colorOf } from './color';
import { clipsOf, columnsOf } from './columns';
import { asksOf, componentOf, linksOf } from './components';
import { inPicture, lyingOf } from './crops';
import { deedsOf } from './deeds';
import { flowOf, sketchOf } from './effects';
import { entersOf } from './entrances';
import { exportsOf } from './exported';
import { fadeOf, unseenOf } from './fades';
import { flag, numberOf, oneOf, standsAt, type Find } from './find';
import { textFlowOf } from './flows';
import { jumpOf } from './jumps';
import { listsOf } from './listed';
import { effectsOf } from './mixing';
import { FIXED, lookup, PARAMS, shapeOf, TURNS } from './names';
import { labelNumberOf } from './numbers';
import { orderingOf } from './orderings';
import { paintsOf } from './paints';
import { leadingOf } from './passages';
import { portsIn } from './ports';
import { routeIn } from './routes';
import { shadeOf } from './shades';
import { showsOf, slotOf } from './slides';
import { spacingOf } from './spacings';
import { anchorsOf, stackOf } from './stacks';
import { parseStyle } from './style';
import { styledOf } from './styles';
import { wayOf } from './ways';
function dashOf(pattern: string | undefined): number[] {
  const lengths = (pattern ?? '3 3')
    .split(/[\s,]+/u)
    .map(Number)
    .filter((length) => length >= 0 && length < 1000);
  return lengths.some((length) => length > 0) ? lengths : [3, 3];
}

function lookOf(find: Find, isLine: boolean): Look {
  return {
    fill: isLine ? undefined : colorOf(find('fillColor'), LOOK.fill),
    gradient: isLine ? undefined : colorOf(find('gradientColor')),
    gradientTo: oneOf(
      find('gradientDirection'),
      ['north', 'east', 'south', 'west', 'radial'],
      'south',
    ),
    ...borderOf(find),
    ...(isLine ? {} : { ...paintsOf(find, 'meguriPaints'), ...effectsOf(find) }),
    body: isLine ? undefined : colorOf(find('swimlaneFillColor')),
    stroke: colorOf(find('strokeColor'), LOOK.stroke),
    strokeWidth: Math.max(0, numberOf(find('strokeWidth'), 1)),
    dash: flag(find('dashed')) ? dashOf(find('dashPattern')) : [],
    ...(flag(find('fixDash')) ? { dashStays: true } : {}),
    opacity: Math.min(1, Math.max(0, numberOf(find('opacity'), 100) / 100)),
    ...fadeOf(find),
    rounded: flag(find('rounded'), isLine),
    shadow: flag(find('shadow')),
    shade: isLine ? undefined : shadeOf(find),
    sketch: sketchOf(find),
  };
}

export function textLookOf(find: Find, isLine: boolean, sides?: CellText['sides']): TextLook {
  const style = numberOf(find('fontStyle'), 0);
  const has = (bit: number): boolean => Math.trunc(style / bit) % 2 === 1;
  const all = numberOf(find('spacing'), 2);
  const inset = (side: string): number => all + numberOf(find(`spacing${side}`), 0);
  const across = { left: -1, center: 0, right: 1 }[
    oneOf(find('labelPosition'), ['left', 'center', 'right'], 'center')
  ];
  const down = { top: -1, middle: 0, bottom: 1 }[
    oneOf(find('verticalLabelPosition'), ['top', 'middle', 'bottom'], 'middle')
  ];
  return {
    size: Math.min(1000, Math.max(1, numberOf(find('fontSize'), isLine ? 11 : TEXT_LOOK.size))),
    family: find('fontFamily') ?? TEXT_LOOK.family,
    color: colorOf(find('fontColor'), TEXT_LOOK.color) ?? TEXT_LOOK.color,
    bold: has(1),
    italic: has(2),
    underline: has(4),
    strike: has(8),
    ...spacingOf(find),
    ...textFlowOf(find),
    align: oneOf(find('align'), ['left', 'center', 'right'], 'center'),
    valign: standsAt(find),
    wraps: find('whiteSpace') === 'wrap',
    sideways: find('horizontal') === '0',
    ...unseenOf(find),
    back: colorOf(find('labelBackgroundColor') ?? (isLine ? 'default' : 'none'), '#ffffff'),
    edge: colorOf(find('labelBorderColor')),
    beside: { x: across, y: down },
    inset: {
      top: inset('Top'),
      right: inset('Right') + (sides?.right ?? 0),
      bottom: inset('Bottom'),
      left: inset('Left') + (sides?.left ?? 0),
    },
  };
}

/** A picture's address in a style, where `;` ends the value, so `;base64` is left out of it. */
function imageOf(value: string | undefined): string | undefined {
  // One from another server is not fetched: whoever sent the file would learn who opens it
  const found = /^data:(?<type>image\/[\w.+-]+),(?<data>.*)$/su.exec(value ?? '')?.groups;
  if (found === undefined) return undefined;
  return found['data']?.startsWith('%') === true || found['data']?.startsWith('<') === true
    ? `data:${found['type'] ?? ''},${found['data']}`
    : `data:${found['type'] ?? ''};base64,${found['data'] ?? ''}`;
}

/** What the style says of a thing of any kind. */
const anyOf = (find: Find) => ({
  locked: flag(find('locked')),
  ...linksOf(find),
  ...asksOf(find),
  ...styledOf(find),
  ...entersOf(find),
  ...labelNumberOf(find),
  ...(find('styleRules') === '0' ? { unruled: true } : {}),
});

function lineIn(find: Find) {
  const body = bodyOf(find);
  return {
    ...routeIn(find),
    curved: flag(find('curved')),
    ...headsOf(find),
    flow: flowOf(find),
    jump: jumpOf(find),
    ...leadingOf(find),
    body,
    look: {
      ...lookOf(find, true),
      fill: isFilled(body) ? colorOf(find('fillColor')) : undefined,
    },
  };
}

function paramsOf(find: Find, shape: string): Shape['params'] {
  const params = [...PARAMS, FIXED].flatMap((name): [string, number][] => {
    const value = numberOf(find(name), Number.NaN);
    return Number.isNaN(value) ? [] : [[name, value]];
  });
  if (hasWords(shape)) params.push(...numbersOf(find));
  params.push(...listsOf(find, shape));
  const turns = TURNS.indexOf(find('direction') ?? '');
  if (turns > 0) params.push(['turns', turns]);
  if (shape === 'folder' && find('tabPosition') !== 'left') params.push([TAB_ON_RIGHT, 1]);
  if (find('perimeter') === 'orthogonalPerimeter') params.push([SQUARELY, 1]);
  if (find('line') === 'vertical') params.push([LINE_DOWN, 1]);
  if (find('tableRender') === 'collapsed') params.push([CELL_LINES, 1]);
  return Object.fromEntries(params);
}

const shapeIn = (find: Find, shape: string) => ({
  shape,
  rotation: numberOf(find('rotation'), 0),
  flipX: flag(find('flipH')),
  flipY: flag(find('flipV')),
  params: paramsOf(find, shape),
  image: imageOf(find('image')),
  ...lyingOf(find),
  // The cells of a table have their places from it, and nothing else can stand there
  container:
    find('childLayout') !== 'tableLayout' &&
    flag(find('dropTarget'), true) &&
    flag(find('container'), shape === 'swimlane'),
  foldable: flag(find('collapsible'), true),
  component: componentOf(find),
  ...wayOf(find('meguriWay'), shape),
  stack: stackOf(find),
  ordering: orderingOf(find),
  anchors: anchorsOf(find),
  ...portsIn(find),
  ...columnsOf(find),
  ...clipsOf(find),
  ...exportsOf(find),
  ...chartOf(find),
  ...slotOf(find),
  ...showsOf(find),
  ...deedsOf(find),
  look: lookOf(shape === 'image' ? inPicture(find) : find, false),
});

/** Works something out when it is first asked for, and only then. */
function once<T>(make: () => T): () => T {
  let made: { readonly it: T } | undefined;
  return () => (made ??= { it: make() }).it;
}

function styleRead(text: string, isLine: boolean) {
  const style = parseStyle(text);
  const find = lookup(style);
  return {
    find,
    ofAny: once(() => anyOf(find)),
    ofLine: once(() => lineIn(find)),
    ofShape: once(() => shapeIn(find, shapeOf(style))),
    /** Without the room that the text of a cell can leave at its sides. */
    textLook: once(() => ({ ...textLookOf(find, isLine), ...(isLine ? { wraps: false } : {}) })),
  };
}
export type StyleRead = ReturnType<typeof styleRead>;
/** The styles of a file that were read already. */
export type KnownStyles = Map<string, StyleRead>;

export function styledIn(text: string, isLine: boolean, known: KnownStyles): StyleRead {
  const key = `${isLine ? 'line' : 'shape'} ${text}`;
  const read = known.get(key) ?? styleRead(text, isLine);
  known.set(key, read);
  return read;
}
