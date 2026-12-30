/** The colors that a thing has on dark paper in place of its own: `light-dark(#fff, #222)` in a style, as diagrams.net has them. */
import type { Color } from '../brands';
import type { Darks, Kept } from '../model';
import { colorOf } from './color';
import { parseStyle } from './style';
import { readStyled } from './styles';
import { color, flag, partsOf, record, type Read } from './values';

const PAIR = /^light-dark\((?<light>.+?),(?<dark>[^,()]+(?:\([^()]*\))?)\)$/iu;

/** Those that the file has for a thing, if any. */
export function darksOf(kept: Kept | undefined): Darks | undefined {
  const style = kept?.cell.attrs['style'] ?? '';
  if (!style.includes('light-dark(')) return undefined;
  const pairs = [...parseStyle(style).values()].flatMap((value): [Color, Color][] => {
    const { light, dark } = PAIR.exec(value)?.groups ?? {};
    const [found, other] = [colorOf(light), colorOf(dark)];
    return found === undefined || other === undefined ? [] : [[found, other]];
  });
  return pairs.length === 0 ? undefined : Object.fromEntries(pairs);
}

const KEYS = [
  'fillColor',
  'gradientColor',
  'swimlaneFillColor',
  'strokeColor',
  'fontColor',
  'labelBackgroundColor',
  'imageBackground',
];
/** The keys of a style with both colors where there are two. */
export function withDarks<T extends Record<string, string | undefined>>(
  entries: T,
  darks: Darks | undefined,
): T {
  if (darks === undefined) return entries;
  const pairs = KEYS.flatMap((key): [string, string][] => {
    const light = entries[key];
    const dark = light === undefined ? undefined : darks[light];
    return light === undefined || dark === undefined ? [] : [[key, `light-dark(${light},${dark})`]];
  });
  return { ...entries, ...Object.fromEntries(pairs) };
}

/** The styles that a thing goes by, whether it goes by the rules of the page, and its dark colors. */
export const readGoesBy = (value: unknown, at: string) => {
  const { get } = partsOf(value, at);
  const darks: Read<Darks> = record(color);
  return {
    styled: get('styled', readStyled, undefined),
    unruled: get('unruled', flag, undefined),
    darks: get('darks', darks, undefined),
  };
};
