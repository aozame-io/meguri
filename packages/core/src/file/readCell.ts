/** One cell of a `.drawio` file as a thing of a drawing. */
import { NO_THING } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import type { End, Kept, Layer, Line, Shape, Thing } from '../model';
import { canFitText } from '../shapes/fitting';
import { aboutOf } from './about';
import { sizeIn, textIn, type CellText } from './cellText';
import { darksOf } from './darks';
import { numberOf, type Find } from './find';
import { asRead } from './kept';
import { alongOf } from './labels';
import { sizingOf } from './stacks';
import { styledIn, textLookOf, type KnownStyles, type StyleRead } from './styleRead';
import { idIn } from './values';
import { elementsOf, type XmlElement } from './xml';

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

type Common = Omit<Layer, 'kind'>;

function lineOf(common: Common, cell: XmlElement, { find, ofLine, textLook }: StyleRead): Line {
  const geometry = geometryOf(cell);
  const points = childAs(geometry, 'points');
  return {
    ...common,
    ...ofLine(),
    kind: 'line',
    from: endOf(find, cell, 'source'),
    to: endOf(find, cell, 'target'),
    via: points === undefined ? [] : elementsOf(points).flatMap((one) => pointOf(one) ?? []),
    textAt: alongOf(geometry),
    textBy: pointOf(childAs(geometry, 'offset')) ?? { x: 0, y: 0 },
    textLook: textLook(),
  };
}

function shapeFrom(common: Common, cell: XmlElement, styled: StyleRead, said: CellText): Shape {
  const { find } = styled;
  const geometry = geometryOf(cell);
  const place = pointOf(geometry) ?? { x: 0, y: 0 };
  const placed = geometry?.attrs['relative'] === '1';
  const shift = placed ? (pointOf(childAs(geometry, 'offset')) ?? { x: 0, y: 0 }) : place;
  const box: Box = {
    ...shift,
    ...sizeIn(geometry),
  };
  const made: Shape = {
    ...common,
    ...styled.ofShape(),
    kind: 'shape',
    box,
    collapsed: cell.attrs['collapsed'] === '1',
    otherSize: sizeOf(childAs(geometry, 'alternateBounds')),
    placed: placed ? place : undefined,
    textLook: said.sides === undefined ? styled.textLook() : textLookOf(find, false, said.sides),
  };
  const fitsText = made.stack === undefined && canFitText(made);
  return { ...made, sizing: sizingOf(find, fitsText, made.textLook.wraps) };
}

/**
 * Reads a cell. `around` is the `object` that carries it, whose attributes are then the id and the text. Many cells of a
 * file have the same style: with the same `known` for all of them, each is read once.
 */
export const readCell = (kept: Kept, known: KnownStyles = new Map()): Thing =>
  asRead(thingFrom(kept, known));
function thingFrom(kept: Kept, known: KnownStyles): Thing {
  const { cell, around } = kept;
  const isShape = cell.attrs['vertex'] === '1';
  const isLine = cell.attrs['edge'] === '1';
  const styled = styledIn(cell.attrs['style'] ?? '', isLine, known);
  const value = (around === undefined ? cell.attrs['value'] : around.attrs['label']) ?? '';
  const said = textIn(value, styled.find, sizeIn(geometryOf(cell)));
  const common: Common = {
    id: idIn((around ?? cell).attrs['id']) ?? NO_THING,
    parent: idIn(cell.attrs['parent']),
    text: said.text,
    hidden: cell.attrs['visible'] === '0',
    ...styled.ofAny(),
    darks: darksOf(kept),
    kept,
    ...aboutOf(around),
  };
  if (isLine) return lineOf(common, cell, styled);
  return isShape ? shapeFrom(common, cell, styled, said) : { ...common, kind: 'layer' };
}
