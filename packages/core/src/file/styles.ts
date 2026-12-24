/** Styles in a file, and what goes by them. */
import type { ColorStyle, Styled, Styles, TextStyle } from '../style';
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
export const readStyles: Read<Styles> = (value, at) => {
  const { get } = partsOf(value, at);
  return { colors: get('colors', list(colorStyle), []), texts: get('texts', list(textStyle), []) };
};
export const readStyled: Read<Styled> = (value, at) => {
  const { get } = partsOf(value, at);
  const [fill, stroke, text, words] = (['fill', 'stroke', 'color', 'text'] as const).map((name) =>
    get<string | undefined>(name, string, undefined),
  );
  return { fill, stroke, color: text, text: words };
};
/** Nothing where there are none. */
export const stylesAs = (styles: Styles | undefined): Styles | undefined =>
  styles === undefined || styles.colors.length + styles.texts.length === 0 ? undefined : styles;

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
  const styled: Styled = {
    fill: heard(find(KEYS.fill)),
    stroke: heard(find(KEYS.stroke)),
    color: heard(find(KEYS.color)),
    text: heard(find(KEYS.text)),
  };
  return styledAs(styled) === undefined ? {} : { styled };
}
export const styledAs = (styled: Styled = {}): Styled | undefined =>
  Object.values(styled).every((id) => id === undefined) ? undefined : styled;
export const styledIn = (styled: Styled | undefined): Record<string, string | undefined> => ({
  [KEYS.fill]: said(styled?.fill),
  [KEYS.stroke]: said(styled?.stroke),
  [KEYS.color]: said(styled?.color),
  [KEYS.text]: said(styled?.text),
});
