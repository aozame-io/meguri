/** What the reader is told when something did not work. */
import { DiagramError } from 'meguri/preact';

import { LinkError } from './link';

export type Failure =
  | 'notOpened'
  | 'gone'
  | 'newer'
  | 'tooLarge'
  | 'tooOld'
  | 'notSaved'
  | 'notTold'
  | 'elsewhere'
  | 'noFolder'
  | 'badLink';

export const isNamed = (error: unknown, ...names: readonly string[]): boolean =>
  error instanceof DOMException && names.includes(error.name);

/** Why it could not be saved: a text such as SQL has no words for some changes. */
export const unsavedFor = (error: unknown): Failure =>
  error instanceof DiagramError ? 'notTold' : 'notSaved';

/** Why a drawing could not be opened. */
export function failureOf(error: unknown): Failure {
  const isLink = error instanceof LinkError;
  if ((isLink || error instanceof DiagramError) && error.isNewer) return 'newer';
  if (error instanceof DiagramError && error.isTooLarge) return 'tooLarge';
  if (error instanceof DiagramError && error.isTooOld) return 'tooOld';
  return isLink ? 'badLink' : 'notOpened';
}
