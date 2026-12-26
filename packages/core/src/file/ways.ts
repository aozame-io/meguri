/** The points of a form in a file. In a `.drawio` style they are a word of our own beside the outline that they make. */
import type { Point } from '../canvas/geometry';
import { COMBINES, type Knot, type Made, type Way } from '../shapes/knots';
import { nameOfWay } from '../shapes/wayForm';
import { DiagramError } from './error';
import { flag, list, number, oneOf, partsOf, point, wrong, type Read } from './values';

const readKnot: Read<Knot> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    at: need('at', point),
    before: get<Point | undefined>('before', point, undefined),
    after: get<Point | undefined>('after', point, undefined),
  };
};
const readMade: Read<Made> = (value, at) => {
  const { need } = partsOf(value, at);
  return { how: need('how', oneOf(...COMBINES)), of: need('of', list(readWay)) };
};
export const readWay: Read<Way> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const knots = need('knots', list(readKnot));
  if (knots.length < 2) throw wrong(`${at}.knots`, 'two points or more');
  const starts = get('starts', list(number), []);
  const isSound = [...starts, knots.length].every(
    (start, i, all) => Number.isInteger(start) && start - (all[i - 1] ?? 0) >= 2,
  );
  if (!isSound) throw wrong(`${at}.starts`, 'the first point of each ring');
  const closed = get('closed', flag, false);
  const made = get('made', readMade, undefined);
  return {
    knots,
    closed,
    ...(starts.length === 0 ? {} : { starts }),
    ...(made === undefined ? {} : { made }),
  };
};
const pair = (one: Point | undefined): number[] | undefined => one && [one.x, one.y];
export const wayAs = ({ knots, closed, starts, made }: Way): unknown => ({
  closed: closed || undefined,
  starts,
  made: made && { how: made.how, of: made.of.map(wayAs) },
  knots: knots.map(({ at, before, after }) => ({
    at: pair(at),
    before: pair(before),
    after: pair(after),
  })),
});

const WAY = 'meguriWay';
export const wayIn = (way: Way | undefined): Record<string, string | undefined> => ({
  [WAY]: way && encodeURIComponent(JSON.stringify(wayAs(way))),
});
/** Nothing where the outline is another one by now: diagrams.net can change that, and keeps our word as it was. */
export function wayOf(text: string | undefined, shape: string): { way?: Way } {
  if (text === undefined) return {};
  try {
    const way = readWay(JSON.parse(decodeURIComponent(text)), WAY);
    return nameOfWay(way) === shape ? { way } : {};
  } catch (error) {
    if (error instanceof DiagramError || error instanceof SyntaxError || error instanceof URIError)
      return {};
    throw error;
  }
}
