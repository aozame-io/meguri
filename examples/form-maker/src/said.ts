/** An answer as it is read, on the screen and on paper. */
import type { WorkflowStep } from 'meguri/react';

import { linesOf } from './form';
import { lang, say } from './words';

const day = new Intl.DateTimeFormat(lang, { dateStyle: 'long' });
const moment = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
export const dayOf = (at: number | Date): string => day.format(at);
export const momentOf = (at: number): string => moment.format(at);

/** Nothing where there is no answer. */
export function saidOf({ kind, data }: WorkflowStep, answer = ''): string {
  if (answer === '') return '';
  if (kind === 'date') return dayOf(new Date(`${answer}T00:00`));
  if (kind === 'many') return linesOf(answer).join(say(', ', '、'));
  if (kind === 'number') {
    const value = Number(answer).toLocaleString(lang, { maximumFractionDigits: 20 });
    return `${value}${lang === 'ja' ? '' : ' '}${data['unit'] ?? ''}`.trim();
  }
  return kind === 'scale' ? `${answer} / ${data['most'] ?? '5'}` : answer;
}
