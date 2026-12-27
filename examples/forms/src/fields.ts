import { diagramFromForm, type StepKind } from 'meguri/react';

/** As high as `Field` is; the form gives it its width. */
const size = { width: 260, height: 84 };
const look = { stroke: '#c5ccd6' };
/** What a form can ask. The name stays in the saved forms, so keep it the same. */
export const FIELDS: readonly StepKind[] = [
  { name: 'text', title: 'Short text', size, look },
  { name: 'long', title: 'Long text', size: { ...size, height: 140 }, span: 2, look },
  { name: 'number', title: 'Number', size, look },
  { name: 'date', title: 'Date', size, look },
  { name: 'choice', title: 'Choice', size, look, data: { options: 'One\nTwo' } },
];

export const firstForm = diagramFromForm(
  [
    { id: 'what', kind: 'text', text: 'What was it for?', data: { required: 'yes' }, span: 2 },
    { id: 'amount', kind: 'number', text: 'Amount', data: { required: 'yes' } },
    { id: 'day', kind: 'date', text: 'Day' },
    { id: 'more', kind: 'long', text: 'Anything else?' },
  ],
  { steps: FIELDS, columns: 2 },
);
