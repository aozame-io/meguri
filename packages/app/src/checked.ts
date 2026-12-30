/**
 * What the app takes from outside: the storage of the browser, the links, the files that the system hands over. Each is
 * checked where it comes in, by a schema of Valibot. What does not fit is not shown, and nothing is deleted for it.
 */
import { MOST } from 'meguri/preact';
import {
  type GenericSchema,
  type InferOutput,
  array,
  blob,
  boolean,
  check,
  custom,
  fallback,
  finite,
  instance,
  is,
  looseObject,
  map,
  maxLength,
  maxSize,
  number,
  object,
  optional,
  picklist,
  pipe,
  regex,
  safeParse,
  strictTuple,
  string,
  toNumber,
  transform,
  unknown,
} from 'valibot';

import type { Version } from './history';
import type { FileHandle, FolderHandle } from './platform';

const Name = pipe(string(), maxLength(MOST.name));
/** A drawing as its file would have it, or a small picture. */
const Text = pipe(string(), maxLength(MOST.file));
const Time = pipe(number(), finite());

/** The value, or nothing when it does not fit. */
export function fitting<S extends GenericSchema>(
  schema: S,
  value: unknown,
): InferOutput<S> | undefined {
  const found = safeParse(schema, value);
  return found.success ? found.output : undefined;
}
/** Those of a list that fit. One that does not takes none of the others with it. Nothing when it is no list. */
export function fittingOf<S extends GenericSchema>(
  schema: S,
  value: unknown,
): InferOutput<S>[] | undefined {
  return fitting(pipe(array(unknown()), maxLength(MOST.list)), value)?.flatMap((one) => {
    const found = safeParse(schema, one);
    return found.success ? [found.output] : [];
  });
}

const hasMethod = (value: unknown, name: string): boolean =>
  typeof value === 'object' &&
  value !== null &&
  typeof Reflect.get(value, name) === 'function' &&
  is(Name, Reflect.get(value, 'name'));
/** A file of the system: from the browser, or from a window of our own, which stands for it with an object. */
export const FileOf = custom<FileHandle>((value) => hasMethod(value, 'getFile'));
export const FolderOf = custom<FolderHandle>((value) => hasMethod(value, 'values'));

/** A short text in `localStorage`, or the id of a drawing. */
export const KeptText = Name;

const PlaceOf = object({ handle: FileOf, changed: Time });
/**
 * A drawing in the list. Only without its id it cannot be opened: where another part does not fit, that part is left out, and
 * the drawing stays in the list. What a later version keeps with it stays too.
 */
export const EntryOf = looseObject({
  id: Name,
  name: fallback(optional(Name), undefined),
  used: fallback(Time, 0),
  picture: fallback(optional(Text), undefined),
  place: fallback(optional(PlaceOf), undefined),
  unsaved: fallback(boolean(), false),
});
export const DrawingText = Text;
/** The one place for a drawing that the first versions of the app had. */
export const DraftOf = object({ text: Text, name: fallback(optional(Name), undefined) });

export const PackedOf = object({
  packed: pipe(
    instance(ArrayBuffer),
    check(({ byteLength }) => byteLength <= MOST.file),
  ),
  name: fallback(optional(Name), undefined),
});
const ReasonOf = picklist(['cut', 'back']);
const Count = pipe(string(), regex(/^\d+(?:\.\d+)?$/u), toNumber(), finite());
/** What the key of an earlier state says of it. */
export const VersionOf = pipe(
  Name,
  transform((key) => ({ key, words: key.split(' ') })),
  object({
    key: string(),
    words: strictTuple([string(), Count, Count, string()]),
  }),
  transform(({ key, words: [, time, size, reason] }): Version => ({
    key,
    time,
    size,
    reason: fitting(ReasonOf, reason),
  })),
);

/** A shape of the reader's own. Its drawing is read when it is put somewhere. */
export const OwnShapeOf = looseObject({ name: Name, drawing: Text });

/** The files of a catalog that was taken from this computer. */
export const CopyOf = looseObject({
  address: Name,
  name: Name,
  files: pipe(map(Name, blob()), maxSize(MOST.files)),
});
