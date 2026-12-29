/** Who approves an expense of the first start, one after another. approvals.ts makes the flows out of that. */
import { APPROVAL, type Way } from './approvals';
import { noteOf } from './seedTables';
import { NO, say, YES } from './words';

export const LIMIT = say('100', '10000');
export const [DIRECTOR, LEAD] = [say('Director', '部長'), say('Team lead', 'チームリーダー')];

/** The first of the approvers, and from some amount on the director too. */
export const longWay = (table: string): Way => ({
  steps: [
    { id: 'start', kind: 'request' },
    { id: 'lead', kind: APPROVAL, data: { approver: LEAD } },
    {
      id: 'large',
      kind: 'condition',
      data: { field: noteOf('COLUMN expenses.amount'), over: LIMIT },
    },
    { id: 'director', kind: APPROVAL, data: { approver: DIRECTOR } },
    { id: 'save', kind: 'save', data: { table } },
    { id: 'done', kind: 'end' },
  ],
  lines: [
    { from: 'start', to: 'lead' },
    { from: 'lead', to: 'large' },
    { from: 'large', to: 'director', text: YES },
    { from: 'large', to: 'save', text: NO },
    { from: 'director', to: 'save' },
    { from: 'save', to: 'done' },
  ],
});
/** One approver, and it is kept. */
export const wayOver = (table: string, approver: string): Way => ({
  steps: [
    { id: 'start', kind: 'request' },
    { id: 'approver', kind: APPROVAL, data: { approver } },
    { id: 'save', kind: 'save', data: { table } },
    { id: 'done', kind: 'end' },
  ],
  lines: [
    { from: 'start', to: 'approver' },
    { from: 'approver', to: 'save' },
    { from: 'save', to: 'done' },
  ],
});
/** The other one for an expense: another button of the same board begins it. */
export const urgentWay = (table: string): Way => wayOver(table, DIRECTOR);
