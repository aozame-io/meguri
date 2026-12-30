/** The forms and pictures of an SVG as shapes. */
import { NO_THING } from '../brands';
import type { Box } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import { drawnShape } from '../editor/ways';
import { newShape } from '../file/fresh';
import type { XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { closed, ellipse, mapped, open, type Path } from '../shapes/path';
import { lengthOf, linkOf, lookOf } from './looks';
import { growthIn, numbersIn, putBy } from './matrix';
import { movesIn } from './pathData';
import { boxed, sizeIn, type Drawing, type Place } from './place';
import { wayOfRings } from './rings';
import type { Values } from './rules';

function radiusIn(said: Values, { width, height }: Box): number {
  const [rx, ry] = [lengthOf(said['rx']), lengthOf(said['ry'])];
  return Math.max(0, Math.min(rx ?? ry ?? 0, ry ?? rx ?? 0, width / 2, height / 2));
}
function boxOf(name: string, said: Values): Box | undefined {
  const at = (key: string): number => sizeIn(said, key);
  if (name === 'rect') return { x: at('x'), y: at('y'), width: at('width'), height: at('height') };
  const [rx, ry] = name === 'circle' ? [at('r'), at('r')] : [at('rx'), at('ry')];
  return name === 'circle' || name === 'ellipse'
    ? { x: at('cx') - rx, y: at('cy') - ry, width: 2 * rx, height: 2 * ry }
    : undefined;
}
function pathOf(name: string, said: Values, box: Box | undefined): Path {
  if (box !== undefined) {
    const { x, y, width, height } = box;
    if (width <= 0 || height <= 0) return [];
    return name === 'rect'
      ? closed([x, y], [x + width, y], [x + width, y + height], [x, y + height])
      : ellipse(x, y, width, height);
  }
  if (name === 'path') return movesIn(said['d'] ?? '');
  if (name === 'line')
    return open([sizeIn(said, 'x1'), sizeIn(said, 'y1')], [sizeIn(said, 'x2'), sizeIn(said, 'y2')]);
  const numbers = numbersIn(said['points'] ?? '');
  const points = numbers.flatMap((x, i): [number, number][] => {
    const y = numbers[i + 1];
    return i % 2 === 0 && y !== undefined ? [[x, y]] : [];
  });
  return name === 'polygon' ? closed(...points) : open(...points);
}

/** Fills an area, or is one of the lines that have none. */
export function drawForm(
  name: string,
  said: Values,
  place: Place,
  drawing: Drawing,
): Shape | undefined {
  const { matrix, opacity } = place;
  const by = growthIn(matrix);
  const { blends, sheet } = drawing;
  const look = lookOf(said, by, { blends, sheet, opacity });
  const isFilled = look.fill !== undefined || look.paints !== undefined;
  if (!isFilled && look.stroke === undefined) return undefined;
  const box = boxOf(name, said);
  const at = box === undefined ? undefined : boxed(box, matrix);
  if (box !== undefined && at !== undefined) {
    const shape = newShape(name === 'rect' ? 'rectangle' : 'ellipse', NO_THING, at.box);
    const radius = name === 'rect' ? radiusIn(said, box) * by : 0;
    return {
      ...shape,
      rotation: at.rotation,
      look: { ...shape.look, ...look, rounded: radius > 0 },
      ...(radius > 0 ? { params: { absoluteArcSize: 1, arcSize: tidy(radius * 2) } } : {}),
    };
  }
  const way = wayOfRings(mapped(pathOf(name, said, box), putBy(matrix)), {
    isFilled: isFilled && look.stroke === undefined,
    evenOdd: isFilled && said['fill-rule']?.trim() === 'evenodd',
  });
  if (way === undefined) return undefined;
  const shape = drawnShape(way, NO_THING);
  const isBent = way.knots.some(({ before, after }) => before !== undefined || after !== undefined);
  const isLine = name === 'line' || (way.knots.length < 3 && !isBent);
  // A line has no area, whatever its color for that is: without one it is not seen
  if (isLine && look.stroke === undefined) return undefined;
  return {
    ...shape,
    look: { ...shape.look, ...look, ...(isLine ? { fill: undefined, paints: undefined } : {}) },
  };
}

const PICTURE = /^data:image\/[\w.+-]+(?:;base64)?,/u;
export function drawPicture(
  element: XmlElement,
  said: Values,
  { matrix, opacity }: Place,
): Shape | undefined {
  const image = linkOf(element)?.replaceAll(/\s+/gu, '');
  const box = {
    x: sizeIn(said, 'x'),
    y: sizeIn(said, 'y'),
    width: sizeIn(said, 'width'),
    height: sizeIn(said, 'height'),
  };
  const at = boxed(box, matrix);
  // One from another server is not fetched: whoever made the file would learn who opens it
  if (at === undefined || image === undefined || !PICTURE.test(image)) return undefined;
  const shape = newShape('image', NO_THING, at.box);
  return { ...shape, image, rotation: at.rotation, look: { ...shape.look, opacity } };
}
