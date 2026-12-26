/** Styles in a file, and what goes by them. */
import { MOST_GAP } from '../columns';
import {
  hasStyles,
  STYLED_PARTS,
  styledBy,
  type ColorStyle,
  type LengthStyle,
  type Mode,
  type Styled,
  type Styles,
  type SwitchStyle,
  type TextStyle,
  type TextStyleLook,
  type Values,
  type WordStyle,
} from '../style';
import { LETTER_CASES, UNDERLINES, type TextFlow } from '../textFlow';
import type { ThemeFonts } from '../theme';
import { extraIn, withExtraIn } from './extras';
import { heard, said, type Find } from './find';
import { readSpacing } from './spacings';
import {
  color,
  flag,
  list,
  number,
  oneOf,
  partsOf,
  record,
  string,
  type Parts,
  type Read,
} from './values';
import type { XmlElement } from './xml';

const STYLES = 'meguriStyles';

/** What a style is in each mode: whatever of its values is said there. */
function modesIn<T extends object>(
  value: unknown,
  at: string,
  own: (get: Parts['get']) => Values<T>,
): { modes?: Readonly<Record<string, Values<T>>> } {
  const values: Read<Values<T>> = (one, on) => {
    const known = Object.entries(own(partsOf(one, on).get)).filter(
      ([, part]) => part !== undefined,
    );
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 残したのは own が返した値だけ
    return Object.fromEntries(known) as Values<T>;
  };
  const modes = partsOf(value, at).get('modes', record(values), undefined);
  return modes === undefined ? {} : { modes };
}
const lengthSaid = (value: unknown, at: string): number =>
  Math.min(MOST_GAP, Math.max(0, number(value, at)));

const colorStyle: Read<ColorStyle> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const dark = get('dark', color, undefined);
  return {
    id: need('id', string),
    name: need('name', string),
    color: need('color', color),
    ...(dark === undefined ? {} : { dark }),
    ...modesIn<{ color: string; dark: string }>(value, at, (own) => ({
      color: own('color', color, undefined),
      dark: own('dark', color, undefined),
    })),
  };
};
/** What a style says of a text beyond how its letters look. */
const flowIn = (get: Parts['get']): Partial<TextStyleLook> => ({
  letterCase: get<TextFlow['letterCase']>('letterCase', oneOf(...LETTER_CASES), undefined),
  underlineAs: get<TextFlow['underlineAs']>('underlineAs', oneOf(...UNDERLINES), undefined),
  paragraphGap: get('paragraphGap', number, undefined),
});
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
    ...flowIn(get),
    ...modesIn<TextStyleLook>(value, at, (own) => ({
      size: own('size', number, undefined),
      family: own('family', string, undefined),
      bold: own('bold', flag, undefined),
      italic: own('italic', flag, undefined),
      underline: own('underline', flag, undefined),
      strike: own('strike', flag, undefined),
      lineHeight: own('lineHeight', number, undefined),
      letterSpacing: own('letterSpacing', number, undefined),
      ...flowIn(own),
    })),
  };
};
const lengthStyle: Read<LengthStyle> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    id: need('id', string),
    name: need('name', string),
    length: need('length', lengthSaid),
    ...modesIn<{ length: number }>(value, at, (own) => ({
      length: own('length', lengthSaid, undefined),
    })),
  };
};
const wordStyle: Read<WordStyle> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    id: need('id', string),
    name: need('name', string),
    words: need('words', string),
    ...modesIn<{ words: string }>(value, at, (own) => ({ words: own('words', string, undefined) })),
  };
};
const switchStyle: Read<SwitchStyle> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    id: need('id', string),
    name: need('name', string),
    on: need('on', flag),
    ...modesIn<{ on: boolean }>(value, at, (own) => ({ on: own('on', flag, undefined) })),
  };
};
const readMode: Read<Mode> = (value, at) => {
  const { need } = partsOf(value, at);
  return { id: need('id', string), name: need('name', string) };
};
const themeFonts: Read<ThemeFonts | undefined> = (value, at) => {
  const { need } = partsOf(value, at);
  return { title: need('title', string), body: need('body', string) };
};
export const readStyles: Read<Styles> = (value, at) => {
  const { get } = partsOf(value, at);
  const lengths = get('lengths', list(lengthStyle), []);
  const words = get('words', list(wordStyle), []);
  const switches = get('switches', list(switchStyle), []);
  const modes = get('modes', list(readMode), []);
  const mode = get('mode', string, undefined);
  const fonts = get('fonts', themeFonts, undefined);
  return {
    colors: get('colors', list(colorStyle), []),
    texts: get('texts', list(textStyle), []),
    ...(lengths.length === 0 ? {} : { lengths }),
    ...(words.length === 0 ? {} : { words }),
    ...(switches.length === 0 ? {} : { switches }),
    ...(modes.length === 0 ? {} : { modes }),
    ...(modes.some(({ id }) => id === mode) ? { mode } : {}),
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
  words: 'meguriWords',
  shown: 'meguriShown',
} as const;
export function styledOf(find: Find): { styled?: Styled } {
  const styled = styledBy((part) => heard(find(KEYS[part])));
  return styledAs(styled) === undefined ? {} : { styled };
}
export const styledAs = (styled: Styled = {}): Styled | undefined =>
  Object.values(styled).every((id) => id === undefined) ? undefined : styled;
export const styledIn = (styled: Styled | undefined): Record<string, string | undefined> =>
  Object.fromEntries(STYLED_PARTS.map((part) => [KEYS[part], said(styled?.[part])]));
