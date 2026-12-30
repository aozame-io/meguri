/** What the clipboard keeps beside the text for other programs: the sums as they were typed, and where they stood. */
import {
  array,
  integer,
  maxLength,
  maxValue,
  minValue,
  nullable,
  number,
  object,
  optional,
  pipe,
  safeParse,
  string,
} from 'valibot';

import { MOST } from '../outside';
import { LookOf, type CellLook } from './look';

export const CARRIED_KIND = 'application/x-meguri-cells';
export type Carried = {
  readonly row: number;
  readonly column: number;
  readonly texts: readonly (readonly string[])[];
  /** How each of them looks, when one does not look as usual. */
  readonly looks?: readonly (readonly (CellLook | null)[])[] | undefined;
};
const At = pipe(number(), integer(), minValue(0), maxValue(MOST.rows));
const CarriedOf = object({
  row: At,
  column: At,
  texts: pipe(
    array(pipe(array(pipe(string(), maxLength(MOST.text))), maxLength(MOST.columns))),
    maxLength(MOST.rows),
  ),
  looks: optional(
    pipe(array(pipe(array(nullable(LookOf)), maxLength(MOST.columns))), maxLength(MOST.rows)),
  ),
});
export function carriedIn(text: string): Carried | undefined {
  if (text === '' || text.length > MOST.file) return undefined;
  try {
    const found = safeParse(CarriedOf, JSON.parse(text));
    return found.success ? found.output : undefined;
  } catch {
    return undefined;
  }
}
