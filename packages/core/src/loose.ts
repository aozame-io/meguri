/**
 * Reads JSON of other programs: what is not as we know it says nothing, and the rest still counts. For files of our own there
 * is `file/values.ts`, which refuses them instead and says where they are wrong.
 */
import { array, custom, is, maxLength, pipe, string, union, unknown } from 'valibot';

import { MOST, numberUpTo, textUpTo } from './outside';

export type Raw = Readonly<Record<string, unknown>>;

const RawOf = custom<Raw>(
  (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
);
const ListOf = pipe(array(unknown()), maxLength(MOST.list));
/** It may hold a picture. */
const TextOf = textUpTo(MOST.file);
const NumberOf = numberUpTo(MOST.number);
const WordOf = union([TextOf, NumberOf]);

export const isRaw = (value: unknown): value is Raw => is(RawOf, value);
export const rawIn = (value: unknown): Raw => (isRaw(value) ? value : {});
export const isText = (value: unknown): value is string => is(TextOf, value);
export const textIn = (value: unknown): string | undefined => (isText(value) ? value : undefined);
/** A number is written as a text by some. */
export const wordIn = (value: unknown): string | undefined =>
  is(WordOf, value) ? String(value) : undefined;
const isNumber = (value: unknown): value is number => is(NumberOf, value);
/** The number, also when it is written as a text. */
export function numberIn(value: unknown, standard: number): number {
  const found = is(string(), value) && value.trim() !== '' ? Number(value) : value;
  return isNumber(found) ? found : standard;
}
/** The entries of a list; `undefined` when it is none, or one without an end. */
export const listIn = (value: unknown): readonly unknown[] | undefined =>
  is(ListOf, value) ? value : undefined;
export const rawsIn = (value: unknown): readonly Raw[] => (listIn(value) ?? []).filter(isRaw);

/** What a text of JSON says; nothing when it is none. */
export function jsonIn(text: string | undefined): unknown {
  if (!isText(text)) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
