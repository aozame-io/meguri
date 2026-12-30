/** How things were before they got a meaning: it is kept with them as a text, so that it goes into every file. */
import type { Means } from '../about';
import { DiagramError } from '../file/error';
import { parseJson, readThing } from '../file/ownRead';
import { thingValue } from '../file/ownWrite';
import { list, partsOf, string } from '../file/values';
import type { Shape, Thing } from '../model';

/** A row as it was made, and what it said until then: nothing for one that is new. */
export type Change = readonly [is: string, was: string];
export type Before = {
  readonly thing: Thing;
  /** What was made of its text. While it still says so, it gets its own text again. */
  readonly said: string;
  /** Shapes that are gone since, as their texts stand in it now. */
  readonly others: readonly Shape[];
  /** What a relation did to the columns of its table. */
  readonly rows: readonly Change[];
};

export function meansOf(
  as: Means['as'],
  { thing, said = '', others = [], rows = [] }: Partial<Before> & Pick<Before, 'thing'>,
): Means {
  const bare: Thing = { ...thing, kept: undefined, means: undefined, told: undefined };
  const was = { thing: thingValue(bare), said, others: others.map(thingValue), rows };
  return { as, was: JSON.stringify(was) };
}

const spaced = (text: string): string => text.replaceAll(/[^\S\n]+/gu, ' ').trim();
/** Whether two texts say the same. A `.drawio` file gives other spaces back than those that went in. */
export const isSaid = (a: string, b: string): boolean => spaced(a) === spaced(b);

/** Nothing for what never had a meaning, and for what somebody else wrote there. */
export function beforeOf({ means }: Thing): Before | undefined {
  if (means?.was === undefined) return undefined;
  try {
    const { need } = partsOf(parseJson(means.was), 'was');
    return {
      thing: need('thing', readThing),
      said: need('said', string),
      others: need('others', list(readThing)).filter((one) => one.kind === 'shape'),
      rows: need('rows', list(list(string))).map(([is = '', was = '']) => [is, was]),
    };
  } catch (error) {
    if (error instanceof DiagramError) return undefined;
    throw error;
  }
}
