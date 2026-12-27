import { diagramFromForm, type StepKind } from 'meguri/react';

import { say } from './words';

/** As high as `Field` is; the form gives it its width. */
const size = { width: 260, height: 84 };
const look = { stroke: '#c5ccd6' };
/** What a form can ask. The name stays in the saved forms, so keep it the same. */
export const FIELDS: readonly StepKind[] = [
  { name: 'text', title: say('Short text', '1 行の文字'), size, look },
  {
    name: 'long',
    title: say('Long text', '長い文字'),
    size: { ...size, height: 140 },
    span: 2,
    look,
  },
  { name: 'number', title: say('Number', '数'), size, look },
  { name: 'date', title: say('Date', '日付'), size, look },
  {
    name: 'choice',
    title: say('Choice', '選択'),
    size,
    look,
    data: { options: say('One\nTwo', '1 つ目\n2 つ目') },
  },
];

export const firstForm = diagramFromForm(
  [
    {
      id: 'what',
      kind: 'text',
      text: say('What was it for?', '何に使いましたか'),
      data: { required: 'yes' },
      span: 2,
    },
    { id: 'amount', kind: 'number', text: say('Amount', '金額'), data: { required: 'yes' } },
    { id: 'day', kind: 'date', text: say('Day', '使った日') },
    { id: 'more', kind: 'long', text: say('Anything else?', '補足') },
  ],
  { steps: FIELDS, columns: 2 },
);
