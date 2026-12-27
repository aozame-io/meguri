/** The flows of the first start. */
import { writeDiagram, type Diagram } from 'meguri/preact';

import { drawn } from './flow';
import { noteOf } from './seedTables';
import { NO, say, YES } from './words';

const LIMIT = say('100', '10000');
const AMOUNT = noteOf('COLUMN expenses.amount');
const DIRECTOR = { approver: say('Director', '部長') };

export const longFlow = (table: string): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', data: { approver: say('Team lead', 'チームリーダー') } },
      { id: 'large', kind: 'condition', data: { field: AMOUNT, over: LIMIT } },
      { id: 'director', kind: 'approval', data: DIRECTOR },
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'lead' },
      { id: 'line-2', from: 'lead', to: 'large' },
      { id: 'line-3', from: 'large', to: 'director', text: YES },
      { id: 'line-4', from: 'large', to: 'save', text: NO },
      { id: 'line-5', from: 'director', to: 'save' },
      { id: 'line-6', from: 'save', to: 'done' },
    ],
  });
export const shortFlow = (table: string): Diagram =>
  drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { id: 'line-1', from: 'start', to: 'save' },
      { id: 'line-2', from: 'save', to: 'done' },
    ],
  });
/** The other one for an expense: another button of the same board begins it. */
export const URGENT_NAME = say('Approve an urgent expense', '急ぎの経費の承認');
export const flowOfUrgent = (table: string): string =>
  writeDiagram(
    drawn({
      steps: [
        { id: 'start', kind: 'request' },
        { id: 'director', kind: 'approval', data: DIRECTOR },
        { id: 'save', kind: 'save', data: { table } },
        { id: 'done', kind: 'end' },
      ],
      lines: [
        { id: 'line-1', from: 'start', to: 'director' },
        { id: 'line-2', from: 'director', to: 'save' },
        { id: 'line-3', from: 'save', to: 'done' },
      ],
    }),
  );
