/** How far apart lines and letters stand, in the style of a cell. diagrams.net has no words for it, so these are our own. */
import { tidy } from '../canvas/marks';
import { TEXT_LOOK, type TextLook } from '../model';
import { numberOf, type Find } from './find';
import { number, partsOf, type Read } from './values';

const LINES = 'meguriLineHeight';
const LETTERS = 'meguriLetterSpacing';
type Spacing = Pick<TextLook, 'lineHeight' | 'letterSpacing'>;

/** Within what can still be read. */
const soundSpacing = ({ lineHeight, letterSpacing }: Spacing): Spacing => ({
  lineHeight: Math.min(5, Math.max(0.5, lineHeight)),
  letterSpacing: Math.min(200, Math.max(-20, letterSpacing)),
});
export const spacingOf = (find: Find): Spacing =>
  soundSpacing({
    lineHeight: numberOf(find(LINES), TEXT_LOOK.lineHeight),
    letterSpacing: numberOf(find(LETTERS), TEXT_LOOK.letterSpacing),
  });
/** Nothing where it is as usual. */
export const spacingIn = ({ lineHeight, letterSpacing }: Spacing) => ({
  [LINES]: lineHeight === TEXT_LOOK.lineHeight ? undefined : String(tidy(lineHeight)),
  [LETTERS]: letterSpacing === TEXT_LOOK.letterSpacing ? undefined : String(tidy(letterSpacing)),
});
export const readSpacing: Read<Spacing> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundSpacing({
    lineHeight: get('lineHeight', number, TEXT_LOOK.lineHeight),
    letterSpacing: get('letterSpacing', number, TEXT_LOOK.letterSpacing),
  });
};
