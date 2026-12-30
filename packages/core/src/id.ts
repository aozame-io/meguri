import type { GenericSchema, InferOutput } from 'valibot';

import { ThingId, sure } from './brands';

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/** An id that no other drawing has, so that things can be pasted from one into another. */
export const newId = (): ThingId => freshId(ThingId);
/** The same for something that is no thing, such as a style: `freshId(StyleId)`. */
export const freshId = <S extends GenericSchema<string>>(of: S): InferOutput<S> =>
  sure(
    of,
    Array.from(
      crypto.getRandomValues(new Uint8Array(12)),
      (byte) => LETTERS[byte % LETTERS.length] ?? 'a',
    ).join(''),
  );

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
