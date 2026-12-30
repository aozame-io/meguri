/** What the reader is told when something did not work. */
import { DiagramError } from 'meguri/preact';

import { LinkError } from './link';

export type Failure =
  | 'notOpened'
  | 'gone'
  | 'newer'
  | 'notSaved'
  | 'elsewhere'
  | 'noFolder'
  | 'badLink';

/** Why a drawing could not be opened. */
export function failureOf(error: unknown): Failure {
  const isLink = error instanceof LinkError;
  if ((isLink || error instanceof DiagramError) && error.isNewer) return 'newer';
  return isLink ? 'badLink' : 'notOpened';
}
