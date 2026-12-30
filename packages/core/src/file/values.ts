/**
 * Reads values out of JSON that anybody may have written: what is not as it has to be is refused, with the place it
 * stands at, and nothing is guessed.
 */
import {
  type GenericSchema,
  type InferOutput,
  boolean as aFlag,
  is,
  safeParse,
  finite,
  number as aNumber,
  pipe,
  strictTuple,
} from 'valibot';

import { Color, CommentId, Coordinate, Length, ModeId, PageId, StyleId, ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { easeOf, type Ease } from '../ease';
import { isRaw, type Raw } from '../loose';
import { isTooMuch, MOST, numberUpTo, textUpTo } from '../outside';
import type { Sides } from '../stack';
import { DiagramError, tooLarge } from './error';

/** `at` is the place in the file, such as `pages[0].things[3].box`. */
export type Read<T> = (value: unknown, at: string) => T;
export type Entry = Raw;

export const wrong = (at: string, wanted: string): DiagramError =>
  new DiagramError(`${at === '' ? 'the file' : at} has to be ${wanted}`);

/** Reads by a schema of Valibot. `wanted` says in words what has to be there. */
export function by<S extends GenericSchema>(schema: S, wanted: string): Read<InferOutput<S>> {
  return (value, at) => {
    const found = safeParse(schema, value, { abortEarly: true });
    if (found.success) return found.output;
    const [issue] = found.issues;
    if (!isTooMuch(issue)) throw wrong(at, wanted);
    throw tooLarge(`${at} is too large: ${issue.message}`);
  };
}

export const entry: Read<Entry> = (value, at) => {
  if (!isRaw(value)) throw wrong(at, 'an object');
  return value;
};
export const string = by(textUpTo(MOST.text), 'a text');
/** One that may hold a picture, or a part of another file. */
export const longString = by(textUpTo(MOST.file), 'a text');
export const number = by(numberUpTo(MOST.number), 'a number');
export const flag = by(aFlag(), 'true or false');
export const color = by(Color, 'a color');
export const thingId = by(ThingId, 'a text');
/** The same for an attribute that may be missing. */
export const idIn = (text: string | undefined): ThingId | undefined =>
  text === undefined ? undefined : thingId(text, 'an id');
export const styleId = by(StyleId, 'a text');
export const styleIn = (text: string | undefined): StyleId | undefined =>
  text === undefined ? undefined : styleId(text, 'a style');
export const modeId = by(ModeId, 'a text');
export const modeIn = (text: string | undefined): ModeId | undefined =>
  text === undefined ? undefined : modeId(text, 'a mode');
export const commentId = by(CommentId, 'a text');
export const pageId = by(PageId, 'a text');
export const oneOf =
  <T extends string>(...names: readonly T[]): Read<T> =>
  (value, at) => {
    const found = names.find((name) => name === value);
    if (found === undefined) throw wrong(at, `one of ${names.join(', ')}`);
    return found;
  };
export const aEase: Read<Ease> = (value, at) => {
  const found = typeof value === 'string' ? easeOf(value) : undefined;
  if (found === undefined) throw wrong(at, 'a way to change the speed');
  return found;
};
/** `null` is written for what has no value where the usual thing is to have one. */
export const maybe =
  <T>(read: Read<T>): Read<T | undefined> =>
  (value, at) =>
    value === null ? undefined : read(value, at);
export const list =
  <T>(read: Read<T>): Read<T[]> =>
  (value, at) => {
    if (!Array.isArray(value)) throw wrong(at, 'a list');
    if (value.length > MOST.list) throw tooLarge(`${at} is too large`);
    return value.map((one: unknown, i) => read(one, `${at}[${String(i)}]`));
  };
export const record =
  <T>(read: Read<T>): Read<Record<string, T>> =>
  (value, at) =>
    Object.fromEntries(
      Object.entries(entry(value, at)).map(([name, one]) => [name, read(one, `${at}.${name}`)]),
    );

/** For places and sizes. The way of a line that ends as far out as a number can say would be looked for without an end. */
const PLACE = strictTuple([Coordinate, Coordinate]);
const BOX = strictTuple([Coordinate, Coordinate, Length, Length]);
/** What is wrong with them: the check above only says that something is. */
const finiteNumber = by(pipe(aNumber(), finite()), 'a number');
const oddNumbers = (value: unknown, at: string, count: number): DiagramError => {
  const found = list(finiteNumber)(value, at);
  if (found.length !== count) return wrong(at, `${String(count)} numbers`);
  const isFar = found.some((one) => Math.abs(one) > MOST.far);
  return wrong(at, isFar ? `numbers up to ${String(MOST.far)}` : 'a box with a size');
};
export const point: Read<Point> = (value, at) => {
  if (!is(PLACE, value)) throw oddNumbers(value, at, 2);
  const [x, y] = value;
  return { x, y };
};
export const box: Read<Box> = (value, at) => {
  if (!is(BOX, value)) throw oddNumbers(value, at, 4);
  const [x, y, width, height] = value;
  return { x, y, width, height };
};

/** A length for each side of a box. */
export const sides: Read<Sides> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    top: need('top', number),
    right: need('right', number),
    bottom: need('bottom', number),
    left: need('left', number),
  };
};

/** Reads the parts of an object by their names. One that is left out has the value it usually has. */
export type Parts = {
  /** Has to be there. */
  readonly need: <T>(name: string, read: Read<T>) => T;
  readonly get: <T>(name: string, read: Read<T>, usual: T) => T;
};
/** The names that were asked for, by the place of what has them. Only kept while somebody wants to know. */
let asked: Map<string, Set<string>> | undefined;
/** Reads something, and tells which names were asked for at each place. All others say nothing to us. */
export function askedBy(read: () => void): ReadonlyMap<string, ReadonlySet<string>> {
  const found = new Map<string, Set<string>>();
  asked = found;
  try {
    read();
  } finally {
    asked = undefined;
  }
  return found;
}
export function partsOf(value: unknown, at: string): Parts {
  const from = entry(value, at);
  const names = asked && (asked.get(at) ?? new Set());
  if (names !== undefined) asked?.set(at, names);
  const place = (name: string): string => (at === '' ? name : `${at}.${name}`);
  return {
    need(name, read) {
      names?.add(name);
      return read(from[name], place(name));
    },
    get(name, read, usual) {
      names?.add(name);
      return from[name] === undefined ? usual : read(from[name], place(name));
    },
  };
}
