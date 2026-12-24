/** The shadow of a shape, in the style of a cell and in the form of our own. */
import { SHADE, soundShade, type Shade } from '../shade';
import { colorOf } from './color';
import { numberOf, type Find } from './find';
import { color, number, partsOf, type Read } from './values';

const KEYS = ['shadowColor', 'shadowOpacity', 'shadowOffsetX', 'shadowOffsetY', 'shadowBlur'];

/** Nothing where the style says nothing of it: then it is the usual one. */
export function shadeOf(find: Find): Shade | undefined {
  if (KEYS.every((key) => find(key) === undefined)) return undefined;
  return soundShade({
    color: colorOf(find('shadowColor'), SHADE.color) ?? SHADE.color,
    opacity: numberOf(find('shadowOpacity'), SHADE.opacity * 100) / 100,
    x: numberOf(find('shadowOffsetX'), SHADE.x),
    y: numberOf(find('shadowOffsetY'), SHADE.y),
    blur: numberOf(find('shadowBlur'), SHADE.blur),
  });
}
export const shadeIn = (shade: Shade | undefined): Record<string, string | undefined> =>
  shade === undefined
    ? {}
    : {
        shadowColor: shade.color,
        shadowOpacity: String(Math.round(shade.opacity * 10_000) / 100),
        shadowOffsetX: String(shade.x),
        shadowOffsetY: String(shade.y),
        shadowBlur: String(shade.blur),
      };

export const readShade: Read<Shade> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundShade({
    color: get('color', color, SHADE.color),
    opacity: get('opacity', number, SHADE.opacity),
    x: get('x', number, SHADE.x),
    y: get('y', number, SHADE.y),
    blur: get('blur', number, SHADE.blur),
  });
};
