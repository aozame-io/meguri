/**
 * Texts and numbers that say what they are, so that none is taken for another. The schema checks what comes from outside. For
 * what is written in the code, or worked out from values that were checked, `sure` gives the type without a look.
 */
import {
  type GenericSchema,
  type InferInput,
  type InferOutput,
  brand,
  check,
  minValue,
  pipe,
  rawTransform,
} from 'valibot';

import { colorOf, type ColorText } from './file/color';
import { MOST, numberUpTo, textUpTo } from './outside';

const id = textUpTo(MOST.name);
export const ThingId = pipe(id, brand('ThingId'));
export type ThingId = InferOutput<typeof ThingId>;
export const PageId = pipe(id, brand('PageId'));
export type PageId = InferOutput<typeof PageId>;

/** Of a color, a text, a length, words or a switch that things share. */
export const StyleId = pipe(id, brand('StyleId'));
export type StyleId = InferOutput<typeof StyleId>;
/** Of a set of values that the styles can have. */
export const ModeId = pipe(id, brand('ModeId'));
export type ModeId = InferOutput<typeof ModeId>;
/** Of a comment, and of an answer to one. */
export const CommentId = pipe(id, brand('CommentId'));
export type CommentId = InferOutput<typeof CommentId>;

/** The kinds of addresses that are ever opened. */
const SAFE = new Set(['http:', 'https:', 'mailto:']);
export const isOpened = ({ protocol }: URL): boolean => SAFE.has(protocol);
/** An address that a press may open. `javascript:` and the like are none. */
export const Address = pipe(
  textUpTo(MOST.text),
  check((text) => URL.canParse(text) && isOpened(new URL(text))),
  brand('Address'),
);
export type Address = InferOutput<typeof Address>;

/** Only what is certainly a color: it ends in an attribute of the picture. */
export const Color = pipe(
  textUpTo(MOST.name),
  rawTransform(({ dataset, addIssue, NEVER }) => {
    const found = colorOf(dataset.value);
    if (found !== undefined) return found;
    addIssue({ message: 'no color' });
    return NEVER;
  }),
  brand('Color'),
);
export type Color = ColorText;

/**
 * The type for a literal, or for what was worked out from values that were checked: `sure(ThingId, 'title')`. It looks at
 * nothing and costs nothing, so it is never for what comes from outside.
 */
export const sure = <S extends GenericSchema>(_: S, value: InferInput<S>): InferOutput<S> => value;

/** Nothing is painted, where a look has to say so. */
export const NO_COLOR = sure(Color, 'none');
/** For looking up what is not said: nothing has this id. */
export const NO_THING = sure(ThingId, '');

/** A place on the sheet, along one of its sides. */
export const Coordinate = pipe(numberUpTo(MOST.far), brand('Coordinate'));
export type Coordinate = InferOutput<typeof Coordinate>;
/** How wide or high something is. */
export const Length = pipe(numberUpTo(MOST.far), minValue(0), brand('Length'));
export type Length = InferOutput<typeof Length>;
