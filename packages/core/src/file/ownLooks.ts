import { soundBorder } from '../border';
/** Reads how things look out of a file of our own form: letters, fills, edges and the ends of lines. */
import { LISTS } from '../lists';
import {
  LOOK,
  NO_ARROW,
  SKETCH_FILLS,
  TEXT_LOOK,
  type Arrow,
  type Flow,
  type Look,
  type RichText,
  type Run,
  type Sketch,
  type TextLook,
} from '../model';
import { soundPaints } from '../paint';
import { readBorder } from './borders';
import { readFade } from './fades';
import { readTextFlow } from './flows';
import { readEffects } from './mixing';
import { readPaint } from './paints';
import { readShade } from './shades';
import { readSpacing } from './spacings';
import {
  type Read,
  color,
  flag,
  list,
  maybe,
  number,
  oneOf,
  partsOf,
  point,
  sides,
  string,
} from './values';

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
    family: get('family', string, undefined),
    back: get('back', color, undefined),
    align: get('align', oneOf('left', 'center', 'right'), undefined),
    level: get('level', maybe(oneOf('sub', 'sup')), undefined),
    list: get('list', oneOf(...LISTS), undefined),
    depth: get('depth', number, undefined),
    above: get('above', number, undefined),
    below: get('below', number, undefined),
    cell: get('cell', color, undefined),
    cellBack: get('cellBack', color, undefined),
    merged: get('merged', flag, undefined),
    upward: get('upward', flag, undefined),
  };
};
/** A text of one look is written as it is, and else as a list of its pieces. */
export const richText: Read<RichText> = (value, at) =>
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
export const look =
  (image: Read<string | undefined>): Read<Look> =>
  (value, at) => {
    const { get } = partsOf(value, at);
    const fade = get('fade', readFade, undefined);
    const border = soundBorder(get('border', readBorder(image), {}));
    const paints = soundPaints(get('paints', list(readPaint(image)), []));
    return {
      fill: get('fill', maybe(color), LOOK.fill),
      gradient: get('gradient', maybe(color), LOOK.gradient),
      gradientTo: get(
        'gradientTo',
        oneOf('north', 'east', 'south', 'west', 'radial'),
        LOOK.gradientTo,
      ),
      ...(paints === undefined ? {} : { paints }),
      ...(border === undefined ? {} : { border }),
      body: get('body', maybe(color), LOOK.body),
      stroke: get('stroke', maybe(color), LOOK.stroke),
      strokeWidth: get('strokeWidth', number, LOOK.strokeWidth),
      dash: get('dash', list(number), LOOK.dash),
      ...(get('dashStays', flag, false) ? { dashStays: true } : {}),
      opacity: get('opacity', number, LOOK.opacity),
      ...(fade === undefined ? {} : { fade }),
      rounded: get('rounded', flag, LOOK.rounded),
      shadow: get('shadow', flag, LOOK.shadow),
      shade: get('shade', readShade, undefined),
      ...readEffects(value, at),
      sketch: get('sketch', maybe(sketch), LOOK.sketch),
    };
  };
export const textLook: Read<TextLook> = (value, at) => {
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
    ...readTextFlow(value, at),
    align: get('align', oneOf('left', 'center', 'right'), TEXT_LOOK.align),
    valign: get('valign', oneOf('top', 'middle', 'bottom'), TEXT_LOOK.valign),
    wraps: get('wraps', flag, TEXT_LOOK.wraps),
    sideways: get('sideways', flag, TEXT_LOOK.sideways),
    ...(get('unseen', flag, false) ? { unseen: true } : {}),
    back: get('back', maybe(color), TEXT_LOOK.back),
    edge: get('edge', color, undefined),
    beside: get('beside', point, TEXT_LOOK.beside),
    inset: get('inset', sides, TEXT_LOOK.inset),
  };
};
export const flow: Read<Flow> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    as: get('as', oneOf('dash', 'dot', 'ring'), 'dash'),
    reverse: get('reverse', flag, false),
    time: get('time', number, undefined),
    count: get('count', number, undefined),
    size: get('size', number, undefined),
  };
};
export const arrow: Read<Arrow> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    head: get('head', string, NO_ARROW.head),
    size: get('size', number, NO_ARROW.size),
    filled: get('filled', flag, NO_ARROW.filled),
  };
};
