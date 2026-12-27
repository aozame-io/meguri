/** A form that people put together in the stories. */
import { diagramFromForm, type StepKind } from 'meguri/preact';

const size = { width: 240, height: 84 };
export const fields: readonly StepKind[] = [
  { name: 'text', title: 'Text', size },
  { name: 'number', title: 'Number', size },
  { name: 'long', title: 'Long text', size: { width: 240, height: 128 }, span: 2 },
];
export const form = diagramFromForm(
  [
    { id: 'what', kind: 'text', text: 'What was it for?', span: 2 },
    { id: 'amount', kind: 'number', text: 'Amount' },
    { id: 'shop', kind: 'text', text: 'Shop' },
    { id: 'more', kind: 'long', text: 'Anything else?' },
  ],
  { steps: fields, columns: 2, width: 520 },
);
