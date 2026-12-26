/** The catalog has a picture of every form, so that a change of one is seen in CI. */
import { expect, test } from 'bun:test';

import { FILE_FORMS } from '../../core/src/shapes/fileForms';
import { FORMS } from '../../core/src/shapes/forms';
import { FORM_NAMES } from '../stories/formNames';

test('a new form is added to the names in the catalog', () => {
  const all = new Set([...Object.keys(FORMS), ...FILE_FORMS.keys()]);
  expect([...FORM_NAMES].toSorted()).toEqual([...all].toSorted());
});
