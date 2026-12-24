/** Opens a drawing in the form of our own, which `ownWrite.ts` writes. */
import {
  LOOK,
  NO_ARROW,
  SKETCH_FILLS,
  TEXT_LOOK,
  type Arrow,
  type Datum,
  type Diagram,
  type End,
  type Flow,
  type Look,
  type Page,
  type RichText,
  type Run,
  type Sketch,
  type TextLook,
  type Thing,
} from '../model';
import { nameOfWay } from '../shapes/wayForm';
import { isDataName } from './about';
import { readComment } from './comments';
import { readComponent, readTold } from './components';
import { readLying } from './crops';
import { DiagramError } from './error';
import { readJump } from './jumps';
import { readKits } from './kits';
import { kept, keptPage, xml } from './ownKept';
import { readRule } from './rules';
import { readShade } from './shades';
import { soundPage } from './sound';
import { readSpacing } from './spacings';
import { readAnchors, readSizing, readStack } from './stacks';
import { readStyled, readStyles } from './styles';
import {
  type Read,
  box,
  color,
  flag,
  list,
  maybe,
  number,
  oneOf,
  partsOf,
  point,
  record,
  sides,
  string,
  wrong,
} from './values';
import { readWay } from './ways';

/** What the first line of a file says it is. */
export const TYPE = 'meguri';
/**
 * Raised when a file is written that this version would read wrongly. What was written before is then changed into the
 * new form as it is opened, one version after the other.
 */
export const VERSION = 1;

const run: Read<Run> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    text: need('text', string),
    bold: get('bold', flag, undefined),
    italic: get('italic', flag, undefined),
    underline: get('underline', flag, undefined),
    strike: get('strike', flag, undefined),
    color: get('color', color, undefined),
    size: get('size', number, undefined),
  };
};
/** A text of one look is written as it is, and else as a list of its pieces. */
const richText: Read<RichText> = (value, at) =>
  typeof value === 'string' ? (value === '' ? [] : [{ text: value }]) : list(run)(value, at);

const sketch: Read<Sketch> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    fill: get('fill', oneOf(...SKETCH_FILLS), 'hachure'),
    gap: get('gap', number, undefined),
    angle: get('angle', number, undefined),
    weight: get('weight', number, undefined),
    jiggle: get('jiggle', number, undefined),
  };
};
const look: Read<Look> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    fill: get('fill', maybe(color), LOOK.fill),
    gradient: get('gradient', maybe(color), LOOK.gradient),
    gradientTo: get('gradientTo', oneOf('north', 'east', 'south', 'west'), LOOK.gradientTo),
    body: get('body', maybe(color), LOOK.body),
    stroke: get('stroke', maybe(color), LOOK.stroke),
    strokeWidth: get('strokeWidth', number, LOOK.strokeWidth),
    dash: get('dash', list(number), LOOK.dash),
    opacity: get('opacity', number, LOOK.opacity),
    rounded: get('rounded', flag, LOOK.rounded),
    shadow: get('shadow', flag, LOOK.shadow),
    shade: get('shade', readShade, undefined),
    sketch: get('sketch', maybe(sketch), LOOK.sketch),
  };
};
const textLook: Read<TextLook> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    size: get('size', number, TEXT_LOOK.size),
    family: get('family', string, TEXT_LOOK.family),
    color: get('color', color, TEXT_LOOK.color),
    bold: get('bold', flag, TEXT_LOOK.bold),
    italic: get('italic', flag, TEXT_LOOK.italic),
    underline: get('underline', flag, TEXT_LOOK.underline),
    strike: get('strike', flag, TEXT_LOOK.strike),
    ...readSpacing(value, at),
    align: get('align', oneOf('left', 'center', 'right'), TEXT_LOOK.align),
    valign: get('valign', oneOf('top', 'middle', 'bottom'), TEXT_LOOK.valign),
    wraps: get('wraps', flag, TEXT_LOOK.wraps),
    sideways: get('sideways', flag, TEXT_LOOK.sideways),
    back: get('back', maybe(color), TEXT_LOOK.back),
    beside: get('beside', point, TEXT_LOOK.beside),
    inset: get('inset', sides, TEXT_LOOK.inset),
  };
};
const end: Read<End> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    thing: get('thing', string, undefined),
    at: get('at', point, undefined),
    point: get('point', point, undefined),
  };
};
const flow: Read<Flow> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    as: get('as', oneOf('dash', 'dot', 'ring'), 'dash'),
    reverse: get('reverse', flag, false),
    time: get('time', number, undefined),
    count: get('count', number, undefined),
    size: get('size', number, undefined),
  };
};
const arrow: Read<Arrow> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    head: get('head', string, NO_ARROW.head),
    size: get('size', number, NO_ARROW.size),
    filled: get('filled', flag, NO_ARROW.filled),
  };
};
const size: Read<{ width: number; height: number }> = (value, at) => {
  const { need } = partsOf(value, at);
  return { width: need('width', number), height: need('height', number) };
};

const datum: Read<Datum> = (value, at) => {
  const [name = '', said, ...more] = list(string)(value, at);
  if (said === undefined || more.length > 0) throw wrong(at, 'a name and a value');
  if (!isDataName(name)) throw wrong(at, 'a name that data can have, and a value');
  return { name, value: said };
};
/** Each name once: in a `.drawio` file there is no place for a second. */
const data: Read<Datum[]> = (value, at) => {
  const found = list(datum)(value, at);
  if (new Set(found.map(({ name }) => name)).size < found.length)
    throw wrong(at, 'a list with each name once');
  return found;
};

type Pictures = Readonly<Record<string, string>>;
/** Only a picture that is in the file: an address would be fetched by whoever opens it. */
const picture: Read<string> = (value, at) => {
  const found = string(value, at);
  if (!/^data:image\/[\w.+-]+[;,]/u.test(found)) throw wrong(at, 'a picture as a data: address');
  return found;
};
const pictureOf =
  (pictures: Pictures): Read<string | undefined> =>
  (value, at) => {
    const name = string(value, at);
    if (!Object.hasOwn(pictures, name)) throw wrong(at, 'the name of one of the pictures');
    return pictures[name];
  };

const thing =
  (image: Read<string | undefined>): Read<Thing> =>
  (value, at) => {
    const { need, get } = partsOf(value, at);
    const kind = need('kind', oneOf('layer', 'shape', 'line'));
    const common = {
      id: need('id', string),
      parent: get('parent', string, undefined),
      text: get('text', richText, []),
      hidden: get('hidden', flag, false),
      locked: get('locked', flag, false),
      copyOf: get('copyOf', string, undefined),
      role: get('role', string, undefined),
      told: get('told', readTold, undefined),
      styled: get('styled', readStyled, undefined),
      unruled: get('unruled', flag, undefined),
      kept: get('drawio', kept, undefined),
      name: get('name', string, undefined),
      link: get('link', string, undefined),
      tooltip: get('tooltip', string, undefined),
      tags: get('tags', list(string), undefined),
      data: get('data', data, undefined),
      placeholders: get('placeholders', flag, undefined),
    };
    if (kind === 'layer') return { ...common, kind };
    const looks = { look: get('look', look, LOOK), textLook: get('textLook', textLook, TEXT_LOOK) };
    if (kind === 'line')
      return {
        ...common,
        ...looks,
        kind,
        from: need('from', end),
        to: need('to', end),
        via: get('via', list(point), []),
        route: get('route', oneOf('straight', 'orthogonal', 'around'), 'straight'),
        curved: get('curved', flag, false),
        start: get('start', arrow, NO_ARROW),
        end: get('end', arrow, NO_ARROW),
        flow: get('flow', flow, undefined),
        jump: get('jump', readJump, undefined),
        textAt: get('textAt', point, { x: 0, y: 0 }),
        textBy: get('textBy', point, { x: 0, y: 0 }),
      };
    const way = get('way', readWay, undefined);
    return {
      ...common,
      ...looks,
      kind,
      // The points say what the outline is
      ...(way === undefined ? { shape: need('shape', string) } : { shape: nameOfWay(way), way }),
      component: get('component', readComponent, undefined),
      box: need('box', box),
      rotation: get('rotation', number, 0),
      flipX: get('flipX', flag, false),
      flipY: get('flipY', flag, false),
      params: get('params', record(number), {}),
      image: get('image', image, undefined),
      ...readLying(value, at),
      container: get('container', flag, false),
      collapsed: get('collapsed', flag, false),
      foldable: get('foldable', flag, false),
      otherSize: get('otherSize', size, undefined),
      placed: get('placed', point, undefined),
      stack: get('stack', readStack, undefined),
      sizing: get('sizing', readSizing, undefined),
      anchors: get('anchors', readAnchors, undefined),
      ports: get('ports', maybe(list(point)), undefined),
    };
  };

const page =
  (image: Read<string | undefined>): Read<Page> =>
  (value, at) => {
    const { need, get } = partsOf(value, at);
    return {
      id: need('id', string),
      name: need('name', string),
      things: need('things', list(thing(image))),
      grid: get('grid', flag, true),
      gridSize: Math.max(1, get('gridSize', number, 10)),
      background: get('background', color, undefined),
      math: get('math', flag, undefined),
      rules: get('rules', list(readRule), undefined),
      comments: get('comments', list(readComment), undefined),
      kept: get('drawio', keptPage, undefined),
    };
  };

/** A thing, and a page, with the pictures in it as they are. */
export const readThing: Read<Thing> = thing(picture);
export const readPage: Read<Page> = page(picture);

/** Whether the text looks like a file of our own form, and not like XML. */
export const isOwn = (text: string): boolean => text.trimStart().startsWith('{');

export function parseJson(source: string): unknown {
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new DiagramError('the drawing is damaged', { cause: error });
  }
}
/** Reads a file of our own form. Throws a `DiagramError` that says where it is wrong. */
export function readOwn(file: unknown): Diagram {
  const { need, get } = partsOf(file, '');
  need('type', oneOf(TYPE));
  const version = need('version', number);
  if (version > VERSION)
    throw new DiagramError('the drawing was made by a later version', { isNewer: true });
  if (version !== VERSION) throw wrong('version', String(VERSION));
  const image = pictureOf(get('pictures', record(picture), {}));
  const pages = need('pages', list(page(image))).map(soundPage);
  if (pages.length === 0) throw wrong('pages', 'a list of at least one page');
  const styles = get('styles', readStyles, undefined);
  const kits = get('kits', readKits(thing(image)), undefined);
  return { pages, styles, kits, kept: get('drawio', xml, undefined), format: 'json' };
}
