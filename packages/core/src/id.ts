import type { GenericSchema, InferOutput } from 'valibot';

import { ThingId, sure } from './brands';

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const LENGTH = 12;
/** Asked for many at once, as each time takes longer than all else about an id. */
const chance = new Uint8Array(LENGTH * 100);
let used = chance.length;
function moreChance(): Uint8Array {
  if (used === chance.length) {
    crypto.getRandomValues(chance);
    used = 0;
  }
  used += LENGTH;
  return chance.subarray(used - LENGTH, used);
}
/** An id that no other drawing has, so that things can be pasted from one into another. */
export const newId = (): ThingId => freshId(ThingId);
/** The same for something that is no thing, such as a style: `freshId(StyleId)`. */
export const freshId = <S extends GenericSchema<string>>(of: S): InferOutput<S> =>
  sure(of, Array.from(moreChance(), (byte) => LETTERS[byte % LETTERS.length] ?? 'a').join(''));

/** A short name that goes by what is in the text: the same picture has the same name in every file. */
export function nameFor(text: string): string {
  let [a, b] = [0xde_ad_be_ef, 0x41_c6_ce_57];
  // oxlint-disable-next-line no-restricted-syntax -- mixes the text sign by sign, and a picture is a long one
  for (let i = 0; i < text.length; i += 1) {
    const code = text.codePointAt(i) ?? 0;
    a = Math.imul(a ^ code, 2_654_435_761);
    b = Math.imul(b ^ code, 1_597_334_677);
  }
  return [a, b].map((half) => (half >>> 0).toString(36)).join('');
}
