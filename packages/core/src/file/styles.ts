/** Styles in a file, and what goes by them. */
import { MOST_GAP } from '../columns';
import {
  hasStyles,
  STYLED_PARTS,
  styledBy,
  type ColorStyle,
  type LengthStyle,
  type Styled,
  type Styles,
  type TextStyle,
} from '../style';
import type { ThemeFonts } from '../theme';
import { extraIn, withExtraIn } from './extras';
import type { Find } from './find';
import { readSpacing } from './spacings';
import { color, flag, list, number, partsOf, string, type Read } from './values';
import type { XmlElement } from './xml';

const STYLES = 'meguriStyles';

const colorStyle: Read<ColorStyle> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const dark = get('dark', color, undefined);
  return {
    id: need('id', string),
    name: need('name', string),
    color: need('color', color),
    ...(dark === undefined ? {} : { dark }),
  };
};
const textStyle: Read<TextStyle> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    id: need('id', string),
    name: need('name', string),
    size: need('size', number),
    family: need('family', string),
    bold: get('bold', flag, false),
    italic: get('italic', flag, false),
    underline: get('underline', flag, false),
    strike: get('strike', flag, false),
    ...readSpacing(value, at),
  };
};
const lengthStyle: Read<LengthStyle> = (value, at) => {
  const { need } = partsOf(value, at);
  const length = Math.min(MOST_GAP, Math.max(0, need('length', number)));
  return { id: need('id', string), name: need('name', string), length };
};
const themeFonts: Read<ThemeFonts | undefined> = (value, at) => {
  const { need } = partsOf(value, at);
  return { title: need('title', string), body: need('body', string) };
};
export const readStyles: Read<Styles> = (value, at) => {
  const { get } = partsOf(value, at);
  const lengths = get('lengths', list(lengthStyle), []);
  const fonts = get('fonts', themeFonts, undefined);
  return {
    colors: get('colors', list(colorStyle), []),
    texts: get('texts', list(textStyle), []),
    ...(lengths.length === 0 ? {} : { lengths }),
    ...(fonts === undefined ? {} : { fonts }),
  };
};
export const readStyled: Read<Styled> = (value, at) => {
  const { get } = partsOf(value, at);
  return styledBy((part) => get<string | undefined>(part, string, undefined));
};
/** Nothing where there are none. */
export const stylesAs = (styles: Styles | undefined): Styles | undefined =>
  styles !== undefined && hasStyles(styles) ? styles : undefined;

/** The styles that the outermost cell of a page carries. */
export const stylesIn = (around: XmlElement | undefined): Styles | undefined =>
  stylesAs(extraIn(around, STYLES, readStyles));
export const withStylesIn = (element: XmlElement, styles: Styles | undefined): XmlElement =>
  withExtraIn(element, STYLES, [
    element.name === 'mxCell' ? undefined : stylesIn(element),
    stylesAs(styles),
  ]);

const KEYS = {
  fill: 'meguriFill',
  stroke: 'meguriStroke',
  color: 'meguriColor',
  text: 'meguriText',
  // The lengths themselves have the shorter words
  gap: 'meguriGapStyle',
  across: 'meguriAcrossStyle',
  down: 'meguriDownStyle',
  radius: 'meguriRadiusStyle',
} as const;
const said = (id: string | undefined): string | undefined =>
  id === undefined ? undefined : encodeURIComponent(id);
function heard(text: string | undefined): string | undefined {
  try {
    return text === undefined ? undefined : decodeURIComponent(text);
  } catch {
    return undefined;
  }
}
export function styledOf(find: Find): { styled?: Styled } {
  const styled = styledBy((part) => heard(find(KEYS[part])));
  return styledAs(styled) === undefined ? {} : { styled };
}
export const styledAs = (styled: Styled = {}): Styled | undefined =>
  Object.values(styled).every((id) => id === undefined) ? undefined : styled;
export const styledIn = (styled: Styled | undefined): Record<string, string | undefined> =>
  Object.fromEntries(STYLED_PARTS.map((part) => [KEYS[part], said(styled?.[part])]));
