/** How cells look, as a file and the clipboard have it: parts of the table by their names, each with what is not as usual there. */
import {
  array,
  integer,
  maxLength,
  maxValue,
  minValue,
  number,
  object,
  optional,
  picklist,
  pipe,
  regex,
  string,
  type InferOutput,
} from 'valibot';

import { Color } from '../brands';
import { MOST } from '../outside';

export const NUMBER_MARKS = [',', '%', '¥', '$', '€', '£'] as const;
export type NumberMark = (typeof NUMBER_MARKS)[number];
export const MOST_DIGITS = 10;

const LOOK = {
  /** What a number is of: `,` only puts its digits into groups of three. */
  number: optional(picklist(NUMBER_MARKS)),
  /** So many digits stand after the point. Left out, as many as it has. */
  digits: optional(pipe(number(), integer(), minValue(0), maxValue(MOST_DIGITS))),
  fill: optional(Color),
  /** The sides that have a line: `t`, `r`, `b` and `l`. */
  lines: optional(pipe(string(), regex(/^t?r?b?l?$/u))),
} as const;
export const LookOf = object(LOOK);
export type CellLook = Readonly<Omit<InferOutput<typeof LookOf>, 'fill'>> & {
  readonly fill?: Color | undefined;
};

/** One cell or a block of them, such as `B2:D9`. What a later one says counts over an earlier one. */
const NAME = /^[A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}[1-9]\d{0,6})?$/u;
export const LooksOf = pipe(
  array(object({ cells: pipe(string(), regex(NAME)), ...LOOK })),
  maxLength(MOST.cells),
);
export type LookPart = CellLook & { readonly cells: string };
