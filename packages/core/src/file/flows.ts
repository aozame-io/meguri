/** What a text does beyond how its letters look, in the style of a cell. diagrams.net has a word for the direction only, so the others are ours. */
import { tidy } from '../canvas/marks';
import {
  DIRECTIONS,
  LETTER_CASES,
  LONG_TEXTS,
  soundAxes,
  soundFlow,
  soundForms,
  UNDERLINES,
  type StyledFlow,
  type TextFlow,
} from '../textFlow';
import { colorOf } from './color';
import { flag, heard, numberOf, said, type Find } from './find';
import {
  flag as yes,
  color,
  number,
  oneOf,
  partsOf,
  string,
  type Parts,
  type Read,
} from './values';

const oneIn = <T extends string>(all: readonly T[], value: string | undefined): T | undefined =>
  all.find((one) => one === value);

const lengthOf = (value: string | undefined): number | undefined =>
  value === undefined ? undefined : numberOf(value, 0);
export const textFlowOf = (find: Find): TextFlow =>
  soundFlow({
    direction: oneIn(DIRECTIONS, find('textDirection')),
    justified: flag(find('meguriJustify')),
    letterCase: oneIn(LETTER_CASES, find('meguriCase')),
    underlineAs: oneIn(UNDERLINES, find('meguriUnderline')),
    paragraphGap: numberOf(find('meguriParagraphGap'), 0),
    weight: numberOf(find('meguriWeight'), 400),
    firstIndent: numberOf(find('meguriFirstIndent'), 0),
    evened: flag(find('meguriEvenLines')),
    trimmed: flag(find('meguriTrim')),
    underlineThick: lengthOf(find('meguriUnderlineThick')),
    underlineBelow: lengthOf(find('meguriUnderlineBelow')),
    underlineColor: colorOf(find('meguriUnderlineColor'), undefined),
    letterForms: find('meguriLetterForms'),
    axes: find('meguriAxes'),
    fontSource: heard(find('fontSource')),
    long: oneIn(LONG_TEXTS, find('meguriLongText')),
    maxLines: numberOf(find('meguriMaxLines'), 0),
    // `meguriAlong` is how a frame arranges what is in it
    along: lengthOf(find('meguriTextAlong')),
    alongAway: lengthOf(find('meguriAlongAway')),
    alongOther: flag(find('meguriAlongOther')),
  });
const length = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : String(tidy(value));
export function textFlowIn(look: TextFlow): Record<string, string | undefined> {
  const { direction, justified, letterCase, underlineAs, paragraphGap, long, maxLines, ...more } =
    soundFlow(look);
  return {
    textDirection: direction,
    meguriJustify: justified === true ? '1' : undefined,
    meguriCase: letterCase,
    meguriUnderline: underlineAs,
    meguriParagraphGap: length(paragraphGap),
    meguriWeight: length(more.weight),
    meguriFirstIndent: length(more.firstIndent),
    meguriEvenLines: more.evened === true ? '1' : undefined,
    meguriTrim: more.trimmed === true ? '1' : undefined,
    meguriUnderlineThick: length(more.underlineThick),
    meguriUnderlineBelow: length(more.underlineBelow),
    meguriUnderlineColor: more.underlineColor,
    meguriLetterForms: more.letterForms,
    meguriAxes: more.axes,
    fontSource: said(more.fontSource),
    meguriLongText: long,
    meguriMaxLines: length(maxLines),
    meguriTextAlong: length(more.along),
    meguriAlongAway: length(more.alongAway),
    meguriAlongOther: more.alongOther === true ? '1' : undefined,
  };
}
const forms: Read<string> = (value, at) => soundForms(string(value, at));
const axes: Read<string> = (value, at) => soundAxes(string(value, at));
/** What a style of a text says of it too. */
export const styledFlowIn = (get: Parts['get']): StyledFlow => ({
  letterCase: get<TextFlow['letterCase']>('letterCase', oneOf(...LETTER_CASES), undefined),
  paragraphGap: get('paragraphGap', number, undefined),
  firstIndent: get('firstIndent', number, undefined),
  weight: get('weight', number, undefined),
  underlineAs: get<TextFlow['underlineAs']>('underlineAs', oneOf(...UNDERLINES), undefined),
  underlineThick: get('underlineThick', number, undefined),
  underlineBelow: get('underlineBelow', number, undefined),
  underlineColor: get('underlineColor', color, undefined),
  letterForms: get('letterForms', forms, undefined),
  axes: get('axes', axes, undefined),
  fontSource: get('fontSource', string, undefined),
});
export const readTextFlow: Read<TextFlow> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundFlow({
    direction: get<TextFlow['direction']>('direction', oneOf(...DIRECTIONS), undefined),
    justified: get('justified', yes, false),
    ...styledFlowIn(get),
    evened: get('evened', yes, false),
    trimmed: get('trimmed', yes, false),
    long: get<TextFlow['long']>('long', oneOf(...LONG_TEXTS), undefined),
    maxLines: get('maxLines', number, 0),
    along: get('along', number, undefined),
    alongAway: get('alongAway', number, undefined),
    alongOther: get('alongOther', yes, false),
  });
};
