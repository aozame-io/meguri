/** The colors, lines and letters of an SVG as those of a shape. */
import type { Border } from '../border';
import { tidy } from '../canvas/marks';
import { colorOf } from '../file/color';
import { elementsOf, type XmlElement } from '../file/xml';
import type { Look, TextLook } from '../model';
import { soundPaints, type Paint, type Stop } from '../paint';
import { nameOf, saidOf, type Sheet, type Values } from './rules';

const UNITS: Readonly<Record<string, number>> = {
  pt: 4 / 3,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};
/** A length in pixels. Nothing for a part of something else. */
export function lengthOf(value: string | undefined): number | undefined {
  const found =
    /^\s*(?<number>[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(?<unit>px|pt|pc|mm|cm|in)?\s*$/iu.exec(
      value ?? '',
    )?.groups;
  if (found === undefined) return undefined;
  return Number(found['number']) * (UNITS[found['unit']?.toLowerCase() ?? ''] ?? 1);
}
/** From 0 to 1, also as `50%`. */
function partOf(value: string | undefined, standard: number): number {
  const number = Number.parseFloat(value ?? '');
  if (!Number.isFinite(number)) return standard;
  return Math.min(1, Math.max(0, value?.trim().endsWith('%') === true ? number / 100 : number));
}

export type Blends = ReadonlyMap<string, XmlElement>;
const idIn = (value: string | undefined): string | undefined =>
  /^\s*(?:url\(\s*["']?)?#(?<id>[^"')]+)/u.exec(value ?? '')?.groups?.['id'];
export const linkOf = ({ attrs }: XmlElement): string | undefined =>
  attrs['href'] ?? attrs['xlink:href'];

/** The colors of a gradient, or of the one that it goes by. */
function stopsOf(blend: XmlElement, blends: Blends, sheet: Sheet, left = 8): Stop[] {
  const own = elementsOf(blend)
    .filter((one) => nameOf(one) === 'stop')
    .flatMap((one): Stop[] => {
      const said = saidOf(one, sheet);
      const color = colorOf(said['stop-color'] ?? '#000000');
      if (color === undefined) return [];
      return [{ at: partOf(said['offset'], 0), color, opacity: partOf(said['stop-opacity'], 1) }];
    });
  const other = blends.get(idIn(linkOf(blend)) ?? '');
  return own.length > 0 || other === undefined || left === 0
    ? own
    : stopsOf(other, blends, sheet, left - 1);
}
function blendOf(value: string, blends: Blends, sheet: Sheet): Paint | undefined {
  const blend = blends.get(idIn(value) ?? '');
  if (blend === undefined) return undefined;
  const stops = stopsOf(blend, blends, sheet);
  if (stops.length === 0) return undefined;
  if (nameOf(blend) === 'radialGradient') return { as: 'radial', stops };
  const at = (name: string, standard: number): number => {
    const said = blend.attrs[name];
    return said?.endsWith('%') === true ? Number.parseFloat(said) / 100 : Number(said ?? standard);
  };
  const [x, y] = [at('x2', 1) - at('x1', 0), at('y2', 0) - at('y1', 0)];
  const angle = (Math.atan2(x, -y) * 180) / Math.PI;
  return { as: 'linear', stops, angle: Number.isFinite(angle) ? tidy((angle + 360) % 360) : 90 };
}

const borderOf = (said: Values): Border => {
  const [cap, join] = [said['stroke-linecap'], said['stroke-linejoin'] ?? 'miter'];
  return {
    ...(cap === 'round' || cap === 'square' ? { cap } : {}),
    ...(join === 'round' ? {} : { join: join === 'bevel' ? 'bevel' : 'miter' }),
  };
};
function dashOf(value: string | undefined, by: number): number[] {
  const lengths = (value ?? '')
    .split(/[\s,]+/u)
    .map((one) => lengthOf(one) ?? 0)
    .map((length) => tidy(length * by));
  if (lengths.every((length) => length <= 0) || lengths.some((length) => length < 0)) return [];
  return lengths.length % 2 === 0 ? lengths : [...lengths, ...lengths];
}
const shown = (value: string | undefined, said: Values): string | undefined =>
  value?.trim().toLowerCase() === 'currentcolor' ? (said['color'] ?? '#000000') : value;

type Seen = { readonly blends: Blends; readonly sheet: Sheet; readonly opacity: number };
/** `by` is how much larger it is drawn than it says. */
export function lookOf(said: Values, by: number, { blends, sheet, opacity }: Seen): Partial<Look> {
  const fill = shown(said['fill'], said) ?? '#000000';
  const stroke = shown(said['stroke'], said);
  const paint = fill.includes('url(') ? blendOf(fill, blends, sheet) : undefined;
  // Of a line that runs from one color to another the first is left
  const blend = stroke?.includes('url(') === true ? blendOf(stroke, blends, sheet) : undefined;
  const width = lengthOf(said['stroke-width']) ?? 1;
  const dash = dashOf(said['stroke-dasharray'], by);
  const fades = {
    fill: partOf(said['fill-opacity'], 1),
    stroke: partOf(said['stroke-opacity'], 1),
  };
  const paints = paint === undefined ? undefined : soundPaints([paint]);
  return {
    // What a color stands for after a `url(…)` counts where there is no such gradient
    fill: paints === undefined ? colorOf(fill.replace(/^\s*url\([^)]*\)\s*/u, '')) : undefined,
    ...(paints === undefined ? {} : { paints }),
    stroke: width === 0 ? undefined : (blend?.stops[0]?.color ?? colorOf(stroke)),
    strokeWidth: tidy(width * by),
    dash,
    ...(dash.length === 0 ? {} : { dashStays: true }),
    border: borderOf(said),
    opacity,
    ...(fades.fill < 1 || fades.stroke < 1 ? { fade: fades } : {}),
  };
}

export function lettersOf(said: Values, by: number): Partial<TextLook> {
  const weight = said['font-weight'] ?? '';
  const [family = ''] = (said['font-family'] ?? '').split(',');
  const align = { middle: 'center', end: 'right' } as const;
  const anchor = said['text-anchor'];
  return {
    size: tidy((lengthOf(said['font-size']) ?? 16) * by),
    ...(family.trim() === '' ? {} : { family: family.trim().replaceAll(/["']/gu, '') }),
    color: colorOf(shown(said['fill'], said) ?? '#000000') ?? '#000000',
    bold: weight === 'bold' || weight === 'bolder' || Number(weight) >= 600,
    italic: said['font-style'] === 'italic' || said['font-style'] === 'oblique',
    align: anchor === 'middle' || anchor === 'end' ? align[anchor] : 'left',
  };
}
export { partOf };
