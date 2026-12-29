import type { FormField } from 'meguri/preact';

import type { PartChange } from './partSettings';

/** The part with that change. What is empty in the data is taken out of it. */
export const changed = (part: FormField, { kind, text, span, data }: PartChange): FormField => ({
  ...part,
  kind: kind ?? part.kind,
  text: text ?? part.text,
  span: span ?? part.span,
  data: Object.fromEntries(
    Object.entries({ ...part.data, ...data }).filter(
      (one): one is [string, string] => one[1] !== undefined,
    ),
  ),
});
