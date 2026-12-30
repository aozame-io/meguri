/** What a text does beyond how its letters look, as CSS. */
import { tidy } from '../canvas/marks';
import type { TextLook } from '../model';
import { axesRule, formsRule, isVertical, type LetterCase, type TextFlow } from '../textFlow';

const CASES = { upper: 'uppercase', lower: 'lowercase', title: 'capitalize' } as const;
export const caseRule = (letterCase: LetterCase | undefined): string | undefined =>
  letterCase && CASES[letterCase];
const STANDS = { top: 'start', middle: 'center', bottom: 'end' } as const;
/** Along the lines: those of a vertical text begin at the top. */
export function alignRule(look: TextLook): string {
  if (look.justified === true) return 'justify';
  if (isDown(look)) return STANDS[look.valign];
  // Where lines begin at the right, `left` is never what is usual
  return look.direction === 'rtl' && look.align === 'left' ? 'end' : look.align;
}
const isDown = (look: TextLook): boolean => isVertical(look) && !look.sideways;
/** From one line to the next, as `align-content` says it. */
export function standRule(look: TextLook): string {
  if (!isDown(look)) return STANDS[look.valign];
  if (look.align === 'center') return 'center';
  return (look.align === 'left') === (look.direction === 'vertical-lr') ? 'start' : 'end';
}
/** Which way it is written. */
export const wayRules = (look: TextLook): [string, string | undefined][] => [
  ['direction', look.direction === 'rtl' ? 'rtl' : undefined],
  ['writing-mode', look.sideways ? 'sideways-lr' : isDown(look) ? look.direction : undefined],
];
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
