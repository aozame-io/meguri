/** What a text does beyond how its letters look, as CSS. */
import { tidy } from '../canvas/marks';
import type { TextLook } from '../model';
import { axesRule, formsRule, type LetterCase, type TextFlow } from '../textFlow';

const CASES = { upper: 'uppercase', lower: 'lowercase', title: 'capitalize' } as const;
export const caseRule = (letterCase: LetterCase | undefined): string | undefined =>
  letterCase && CASES[letterCase];
export const alignRule = ({ justified, align }: TextLook): string =>
  justified === true ? 'justify' : align;
const px = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : `${String(tidy(value))}px`;
/** What only few texts have. */
export const letterRules = (look: TextLook): [string, string | undefined][] => [
  ['text-underline-offset', look.underline ? px(look.underlineBelow) : undefined],
  ['text-indent', px(look.firstIndent)],
  ['text-wrap', look.evened === true ? 'balance' : undefined],
  ['text-box', look.trimmed === true ? 'trim-both cap alphabetic' : undefined],
  ['font-feature-settings', formsRule(look)],
  ['font-variation-settings', axesRule(look)],
];
/** For a text that ends with “…”. Browsers cut after some lines only with these names. */
export const cutRules = ({ long, maxLines }: TextFlow): [string, string][] =>
  long === 'cut'
    ? maxLines === undefined
      ? [
          ['overflow', 'hidden'],
          ['text-overflow', 'ellipsis'],
        ]
      : [
          ['overflow', 'hidden'],
          ['display', '-webkit-box'],
          ['-webkit-box-orient', 'vertical'],
          ['-webkit-line-clamp', String(maxLines)],
        ]
    : [];
