/** The files of fonts in a drawing. */
import { isFamily, isFontAddress, isWeight, type FontFile } from '../fontFile';
import { extraIn, withExtraIn } from './extras';
import { flag, list, longString, partsOf, string, wrong, type Read } from './values';
import type { XmlElement } from './xml';

const FONTS = 'meguriFonts';

const sound =
  (read: Read<string>, isSound: (text: string) => boolean, wanted: string): Read<string> =>
  (value, at) => {
    const found = read(value, at);
    if (!isSound(found)) throw wrong(at, wanted);
    return found;
  };
const font: Read<FontFile> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    id: need('id', string),
    family: need('family', sound(string, isFamily, 'the name of a font')),
    weight: get('weight', sound(string, isWeight, 'a weight such as 400 or 100 900'), '400'),
    italic: get('italic', flag, false),
    // An address elsewhere would be fetched by whoever opens it
    file: need('file', sound(longString, isFontAddress, 'a font as a data: address')),
    letters: get('letters', string, undefined),
  };
};
/** Nothing where there are none. */
export const readFonts: Read<readonly FontFile[] | undefined> = (value, at) => {
  const found = list(font)(value, at);
  return found.length === 0 ? undefined : found;
};
export const fontAs = ({ weight, italic, ...rest }: FontFile): unknown => ({
  ...rest,
  ...(weight === '400' ? {} : { weight }),
  ...(italic ? { italic } : {}),
});
const allAs = (fonts: readonly FontFile[] = []): unknown =>
  fonts.length === 0 ? undefined : fonts.map(fontAs);

export const fontsOf = (around: XmlElement | undefined): readonly FontFile[] | undefined =>
  extraIn(around, FONTS, readFonts);
export const withFontsOf = (
  element: XmlElement,
  fonts: readonly FontFile[] | undefined,
): XmlElement =>
  withExtraIn(element, FONTS, [
    allAs(element.name === 'mxCell' ? undefined : fontsOf(element)),
    allAs(fonts),
  ]);
