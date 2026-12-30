/**
 * Texts and numbers that say what they are, so that none is taken for another. The schema checks what comes from outside. For
 * what is written in the code, or worked out from values that were checked, `sure` gives the type without a look.
 */
import {
  type GenericSchema,
  type InferInput,
  type InferOutput,
  brand,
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
