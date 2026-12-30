import { isFilled } from '../body';
import { NO_THING } from '../brands';
/** One cell of a `.drawio` file as a thing of a drawing. */
import type { Box, Point } from '../canvas/geometry';
import { SQUARELY } from '../lines/levels';
import {
  LOOK,
  NO_ARROW,
  TEXT_LOOK,
  type Arrow,
  type End,
  type Kept,
  type Layer,
  type Line,
  type Look,
  type Shape,
  type TextLook,
  type Thing,
} from '../model';
import { isBpmn, numbersOf } from '../shapes/bpmnWords';
import { LINE_DOWN } from '../shapes/fileForms';
import { canFitText } from '../shapes/fitting';
import { CELL_LINES } from '../shapes/tables';
import { TAB_ON_RIGHT } from '../shapes/umlForms';
import { aboutOf } from './about';
import { bodyOf } from './bodies';
import { borderOf } from './borders';
import { chartOf } from './charts';
import { colorOf } from './color';
import { clipsOf, columnsOf } from './columns';
import { asksOf, componentOf, linksOf } from './components';
import { inPicture, lyingOf } from './crops';
import { darksOf } from './darks';
import { deedsOf } from './deeds';
import { flowOf, sketchOf } from './effects';
import { entersOf } from './entrances';
import { exportsOf } from './exported';
import { fadeOf, unseenOf } from './fades';
import { flag, numberOf, oneOf, type Find } from './find';
import { textFlowOf } from './flows';
import { readHtml } from './html';
import { jumpOf } from './jumps';
import { asRead } from './kept';
import { effectsOf } from './mixing';
import { FIXED, lookup, PARAMS, shapeOf, TURNS } from './names';
import { labelNumberOf } from './numbers';
import { orderingOf } from './orderings';
import { paintsOf } from './paints';
import { leadingOf } from './passages';
import { portsIn } from './ports';
import { routeIn } from './routes';
import { shadeOf } from './shades';
import { slotOf } from './slides';
import { spacingOf } from './spacings';
import { anchorsOf, sizingOf, stackOf } from './stacks';
import { parseStyle } from './style';
import { styledOf } from './styles';
import { idIn } from './values';
import { wayOf } from './ways';
import { elementsOf, type XmlElement } from './xml';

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
    ...(isLine ? {} : { ...paintsOf(find, 'meguriPaints'), ...borderOf(find), ...effectsOf(find) }),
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

function textLookOf(find: Find, isLine: boolean): TextLook {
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
    valign: oneOf(find('verticalAlign'), ['top', 'middle', 'bottom'], 'middle'),
    wraps: find('whiteSpace') === 'wrap',
    sideways: find('horizontal') === '0',
    ...unseenOf(find),
    back: colorOf(find('labelBackgroundColor') ?? (isLine ? 'default' : 'none'), '#ffffff'),
    edge: colorOf(find('labelBorderColor')),
    beside: { x: across, y: down },
    inset: {
      top: inset('Top'),
      right: inset('Right'),
      bottom: inset('Bottom'),
      left: inset('Left'),
    },
  };
}

const pointOf = (element: XmlElement | undefined): Point | undefined =>
  element === undefined
    ? undefined
    : { x: numberOf(element.attrs['x'], 0), y: numberOf(element.attrs['y'], 0) };

export const geometryOf = (cell: XmlElement): XmlElement | undefined =>
  elementsOf(cell, 'mxGeometry').at(0);

const childAs = (geometry: XmlElement | undefined, as: string): XmlElement | undefined =>
  geometry === undefined ? undefined : elementsOf(geometry).find((one) => one.attrs['as'] === as);

function sizeOf(element: XmlElement | undefined): Shape['otherSize'] {
  const [width, height] = [element?.attrs['width'], element?.attrs['height']].map((side) =>
    numberOf(side, 0),
  );
  if (width === undefined || height === undefined || width <= 0 || height <= 0) return undefined;
  return { width, height };
}

const arrowOf = (find: Find, side: 'start' | 'end'): Arrow => ({
  head: find(`${side}Arrow`) ?? (side === 'end' ? 'classic' : NO_ARROW.head),
  size: Math.min(200, Math.max(0, numberOf(find(`${side}Size`), 6))),
  filled: flag(find(`${side}Fill`), true),
});

function endOf(find: Find, cell: XmlElement, side: 'source' | 'target'): End {
  const name = side === 'source' ? 'exit' : 'entry';
  const [x, y] = [find(`${name}X`), find(`${name}Y`)];
  return {
    thing: idIn(cell.attrs[side]),
    at:
      x === undefined || y === undefined ? undefined : { x: numberOf(x, 0.5), y: numberOf(y, 0.5) },
    point: pointOf(childAs(geometryOf(cell), `${side}Point`)),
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

type Common = Omit<Layer, 'kind'>;

function lineOf(common: Common, cell: XmlElement, find: Find): Line {
  const geometry = geometryOf(cell);
  const points = childAs(geometry, 'points');
  const body = bodyOf(find);
  return {
    ...common,
    kind: 'line',
    from: endOf(find, cell, 'source'),
    to: endOf(find, cell, 'target'),
    via: points === undefined ? [] : elementsOf(points).flatMap((one) => pointOf(one) ?? []),
    ...routeIn(find),
    curved: flag(find('curved')),
    start: arrowOf(find, 'start'),
    end: arrowOf(find, 'end'),
    flow: flowOf(find),
    jump: jumpOf(find),
    ...leadingOf(find),
    body,
    textAt: { x: numberOf(geometry?.attrs['x'], 0), y: numberOf(geometry?.attrs['y'], 0) },
    textBy: pointOf(childAs(geometry, 'offset')) ?? { x: 0, y: 0 },
    look: {
      ...lookOf(find, true),
      fill: isFilled(body) ? colorOf(find('fillColor')) : undefined,
    },
    textLook: { ...textLookOf(find, true), wraps: false },
  };
}

function shapeFrom(common: Common, cell: XmlElement, find: Find, shape: string): Shape {
  const geometry = geometryOf(cell);
  const place = pointOf(geometry) ?? { x: 0, y: 0 };
  const placed = geometry?.attrs['relative'] === '1';
  const shift = placed ? (pointOf(childAs(geometry, 'offset')) ?? { x: 0, y: 0 }) : place;
  const box: Box = {
    ...shift,
    width: Math.max(0, numberOf(geometry?.attrs['width'], 0)),
    height: Math.max(0, numberOf(geometry?.attrs['height'], 0)),
  };
  const params = [...PARAMS, FIXED].flatMap((name): [string, number][] => {
    const value = numberOf(find(name), Number.NaN);
    return Number.isNaN(value) ? [] : [[name, value]];
  });
  if (isBpmn(shape)) params.push(...numbersOf(find));
  const turns = TURNS.indexOf(find('direction') ?? '');
  if (turns > 0) params.push(['turns', turns]);
  if (shape === 'folder' && find('tabPosition') !== 'left') params.push([TAB_ON_RIGHT, 1]);
  if (find('perimeter') === 'orthogonalPerimeter') params.push([SQUARELY, 1]);
  if (find('line') === 'vertical') params.push([LINE_DOWN, 1]);
  if (find('tableRender') === 'collapsed') params.push([CELL_LINES, 1]);
  const made: Shape = {
    ...common,
    kind: 'shape',
    shape,
    box,
    rotation: numberOf(find('rotation'), 0),
    flipX: flag(find('flipH')),
    flipY: flag(find('flipV')),
    params: Object.fromEntries(params),
    image: imageOf(find('image')),
    ...lyingOf(find),
    // The cells of a table have their places from it, and nothing else can stand there
    container:
      find('childLayout') !== 'tableLayout' &&
      flag(find('dropTarget'), true) &&
      flag(find('container'), shape === 'swimlane'),
    collapsed: cell.attrs['collapsed'] === '1',
    foldable: flag(find('collapsible'), true),
    otherSize: sizeOf(childAs(geometry, 'alternateBounds')),
    placed: placed ? place : undefined,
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
    ...deedsOf(find),
    look: lookOf(shape === 'image' ? inPicture(find) : find, false),
    textLook: textLookOf(find, false),
  };
  const fitsText = made.stack === undefined && canFitText(made);
  return { ...made, sizing: sizingOf(find, fitsText, made.textLook.wraps) };
}

/** Reads a cell. `around` is the `object` that carries it, whose attributes are then the id and the text. */
export const readCell = (kept: Kept): Thing => asRead(thingFrom(kept));
function thingFrom(kept: Kept): Thing {
  const { cell, around } = kept;
  const style = parseStyle(cell.attrs['style'] ?? '');
  const find = lookup(style);
  const isShape = cell.attrs['vertex'] === '1';
  const isLine = cell.attrs['edge'] === '1';
  const value = (around === undefined ? cell.attrs['value'] : around.attrs['label']) ?? '';
  const common: Common = {
    id: idIn((around ?? cell).attrs['id']) ?? NO_THING,
    parent: idIn(cell.attrs['parent']),
    text:
      find('html') === '1'
        ? readHtml(value, numberOf(find('fontSize'), TEXT_LOOK.size))
        : value === ''
          ? []
          : [{ text: value }],
    hidden: cell.attrs['visible'] === '0',
    locked: flag(find('locked')),
    ...linksOf(find),
    ...asksOf(find),
    ...styledOf(find),
    ...entersOf(find),
    ...labelNumberOf(find),
    darks: darksOf(kept),
    ...(find('styleRules') === '0' ? { unruled: true } : {}),
    kept,
    ...aboutOf(around),
  };
  if (isLine) return lineOf(common, cell, find);
  return isShape ? shapeFrom(common, cell, find, shapeOf(style)) : { ...common, kind: 'layer' };
}
