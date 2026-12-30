/** What a text does beyond how its letters look, in the style of a cell. diagrams.net has a word for the direction only, so the others are ours. */
import { tidy } from '../canvas/marks';
import {
  DIRECTIONS,
  LETTER_CASES,
  LONG_TEXTS,
  soundFlow,
  UNDERLINES,
  type TextFlow,
} from '../textFlow';
import { flag, numberOf, type Find } from './find';
import { flag as yes, number, oneOf, partsOf, type Read } from './values';

const oneIn = <T extends string>(all: readonly T[], value: string | undefined): T | undefined =>
  all.find((one) => one === value);

export const textFlowOf = (find: Find): TextFlow =>
  soundFlow({
    direction: oneIn(DIRECTIONS, find('textDirection')),
    justified: flag(find('meguriJustify')),
    letterCase: oneIn(LETTER_CASES, find('meguriCase')),
    underlineAs: oneIn(UNDERLINES, find('meguriUnderline')),
    paragraphGap: numberOf(find('meguriParagraphGap'), 0),
    long: oneIn(LONG_TEXTS, find('meguriLongText')),
    maxLines: numberOf(find('meguriMaxLines'), 0),
  });
export function textFlowIn(look: TextFlow): Record<string, string | undefined> {
  const { direction, justified, letterCase, underlineAs, paragraphGap, long, maxLines } =
    soundFlow(look);
  return {
    textDirection: direction,
    meguriJustify: justified === true ? '1' : undefined,
    meguriCase: letterCase,
    meguriUnderline: underlineAs,
    meguriParagraphGap: paragraphGap === undefined ? undefined : String(tidy(paragraphGap)),
    meguriLongText: long,
    meguriMaxLines: maxLines === undefined ? undefined : String(maxLines),
  };
}
export const readTextFlow: Read<TextFlow> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundFlow({
    direction: get<TextFlow['direction']>('direction', oneOf(...DIRECTIONS), undefined),
    justified: get('justified', yes, false),
    letterCase: get<TextFlow['letterCase']>('letterCase', oneOf(...LETTER_CASES), undefined),
    underlineAs: get<TextFlow['underlineAs']>('underlineAs', oneOf(...UNDERLINES), undefined),
    paragraphGap: get('paragraphGap', number, 0),
    long: get<TextFlow['long']>('long', oneOf(...LONG_TEXTS), undefined),
    maxLines: get('maxLines', number, 0),
  });
};
