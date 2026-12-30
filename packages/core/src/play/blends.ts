/** What lies between two looks and two places, and which things have something in between at all. */
import type { Color, ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { LOOK, type End, type Look, type Shape, type TextLook } from '../model';
import { mixed } from '../visio/colors';
import type { Drawn } from './pairing';

const HEX = /^#[\da-f]{6}$/iu;
const isHex = (color: string | undefined): boolean => color !== undefined && HEX.test(color);

export const part = (from: number, to: number, at: number): number => from + (to - from) * at;
export const point = (from: Point, to: Point, at: number): Point => ({
  x: part(from.x, to.x, at),
  y: part(from.y, to.y, at),
});
/** Something that swings too far does not get smaller than nothing. */
export const boxAt = (from: Box, to: Box, at: number): Box => ({
  ...point(from, to, at),
  width: Math.max(0, part(from.width, to.width, at)),
  height: Math.max(0, part(from.height, to.height, at)),
});
const share = (at: number): number => Math.min(1, Math.max(0, at));
function colorAt<T extends string | undefined>(from: T, to: T, at: number): T | Color {
  return from !== undefined && to !== undefined && from !== to && isHex(from) && isHex(to)
    ? mixed(from, to, share(at))
    : to;
}
export const lookAt = (from: Look, to: Look, at: number): Look => ({
  ...to,
  fill: colorAt(from.fill, to.fill, at),
  body: colorAt(from.body, to.body, at),
  stroke: colorAt(from.stroke, to.stroke, at),
  gradient: colorAt(from.gradient, to.gradient, at),
  strokeWidth: Math.max(0, part(from.strokeWidth, to.strokeWidth, at)),
  opacity: share(part(from.opacity, to.opacity, at)),
});
export const textLookAt = (from: TextLook, to: TextLook, at: number): TextLook => ({
  ...to,
  color: colorAt(from.color, to.color, at),
  size: Math.max(1, part(from.size, to.size, at)),
  lineHeight: Math.max(0, part(from.lineHeight, to.lineHeight, at)),
  letterSpacing: part(from.letterSpacing, to.letterSpacing, at),
});

/** Whether there is anything between two colors. */
const kindOf = (color: string | undefined): string | undefined => (isHex(color) ? '#' : color);
const lookOf = (look: Look) => ({
  ...look,
  fill: kindOf(look.fill),
  body: kindOf(look.body),
  stroke: kindOf(look.stroke),
  gradient: kindOf(look.gradient),
  strokeWidth: 0,
  opacity: 0,
});
/** All that has nothing between one and the other: such things fade into each other. */
export const bodyOf = (thing: Drawn): string => {
  const { kind, look } = thing;
  if (kind === 'line') {
    const { route, leans, curved, start, end, body, jump, flow, via } = thing;
    return JSON.stringify([
      [lookOf(look), route, leans, curved, start, end, body, jump, flow],
      via.length,
    ]);
  }
  const {
    shape,
    flipX,
    flipY,
    params,
    image,
    fit,
    crop,
    tone,
    small,
    chart,
    way,
    clips,
    masks,
    collapsed,
  } = thing;
  return JSON.stringify([
    [lookOf(look), shape, flipX, flipY, Object.keys(params).toSorted()],
    [image, fit, crop, tone, small, chart, way, clips, masks, collapsed],
  ]);
};
export const wordsOf = ({ text, textLook }: Drawn): string =>
  JSON.stringify([
    text,
    { ...textLook, color: kindOf(textLook.color), size: 0, lineHeight: 0, letterSpacing: 0 },
  ]);

export const faint = <T extends Drawn>(thing: T, opacity: number): T => ({
  ...thing,
  look: { ...thing.look, opacity: share(thing.look.opacity * opacity) },
});
/** Only what it says, without what lies in it. */
export const letters = (thing: Shape, id: ThingId): Shape => ({
  ...thing,
  id,
  look: { ...LOOK, fill: undefined, stroke: undefined, opacity: thing.look.opacity },
  image: undefined,
  chart: undefined,
  container: false,
  clips: undefined,
  masks: undefined,
  scrolls: undefined,
});
export const wordless = (thing: Shape): Shape => ({
  ...thing,
  textLook: { ...thing.textLook, unseen: true },
});

export const endAt = (was: End, now: End, at: number): End => ({
  ...now,
  at: was.at && now.at && point(was.at, now.at, at),
  point: was.point && now.point && point(was.point, now.point, at),
});
