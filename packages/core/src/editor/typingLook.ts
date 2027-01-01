/** The letters in the field for a text, as they are in the drawing. */
import { quoted } from '../fontFile';
import type { TextLook } from '../model';
import { axesRule, formsRule, isVertical } from '../textFlow';
import { alignRule, caseRule } from './flowRules';

export const lettersAs = (look: TextLook, scale: number) => ({
  fontFamily: quoted(look.family),
  fontWeight: look.bold ? 'bold' : String(look.weight ?? 'normal'),
  fontStyle: look.italic ? 'italic' : 'normal',
  textAlign: isVertical(look) ? look.align : alignRule(look),
  textTransform: caseRule(look.letterCase) ?? 'none',
  lineHeight: String(look.lineHeight),
  letterSpacing: `${String(look.letterSpacing * scale)}px`,
  textIndent: `${String((look.firstIndent ?? 0) / look.size)}em`,
  textWrap: look.evened === true ? 'balance' : '',
  fontFeatureSettings: formsRule(look) ?? '',
  fontVariationSettings: axesRule(look) ?? '',
});
