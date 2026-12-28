/** When a button of a board is there: always, or only while the row that is open has some value. */
import type { StepData } from 'meguri/preact';

import { PRESSER, saidOf, type Said } from './sets';
import type { Member } from './store';
import type { Kept } from './useKept';
import { isFor } from './user';

/** The names in the data for the two things that can be asked: the title of a field, and what it has to say. Both have to hold. */
export const WHENS = [
  ['when', 'whenIs'],
  ['whenAlso', 'whenAlsoIs'],
] as const;

export const isMeant = (
  { data }: { readonly data: StepData },
  said: readonly Said[],
  { user, kept }: { user: Member | undefined; kept: Pick<Kept, 'organization'> },
): boolean =>
  WHENS.every(([when, whenIs]) => {
    const { [when]: title = '', [whenIs]: asked = '' } = data;
    if (title === '') return true;
    const text = saidOf(said, title)?.text ?? '';
    // A name that nobody has is for whoever comes
    return asked === PRESSER ? text !== '' && isFor(kept.organization, user, text) : text === asked;
  });
