/** What a text does beyond how its letters look, as CSS. */
import type { TextLook } from '../model';
import type { LetterCase, TextFlow } from '../textFlow';

const CASES = { upper: 'uppercase', lower: 'lowercase', title: 'capitalize' } as const;
export const caseRule = (letterCase: LetterCase | undefined): string | undefined =>
  letterCase && CASES[letterCase];
export const alignRule = ({ justified, align }: TextLook): string =>
  justified === true ? 'justify' : align;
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
