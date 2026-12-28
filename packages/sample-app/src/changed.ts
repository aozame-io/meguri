import type { FormField } from 'meguri/preact';

import type { PartChange } from './partSettings';

/** The part with that change. What is empty in the data is taken out of it. */
export const changed = (part: FormField, { text, span, data }: PartChange): FormField => ({
  ...part,
  text: text ?? part.text,
  span: span ?? part.span,
  data: Object.fromEntries(
    Object.entries({ ...part.data, ...data }).filter(
      (one): one is [string, string] => one[1] !== undefined,
    ),
  ),
});
