/** What a form asks at the moment, and what is wrong with an answer. */
import type { FormField, WorkflowProblem, WorkflowStep } from 'meguri/react';

import { say, YES } from './words';

/** By the id of the part. Several choices stand on a line each. */
export type Answers = Readonly<Record<string, string>>;

export const linesOf = (text = ''): string[] => [
  ...new Set(text.split('\n').filter((line) => line.trim() !== '')),
];
export const stepsOf = ({ data }: WorkflowStep): string[] => {
  const most = Math.min(10, Math.max(2, Math.round(Number(data['most'])) || 5));
  return Array.from({ length: most }, (_, i) => String(i + 1));
};
/** What can be answered, where that is known beforehand. */
export const answersOf = (field: WorkflowStep): readonly string[] => {
  if (['list', 'one', 'many'].includes(field.kind)) return linesOf(field.data['options']);
  if (field.kind === 'yes') return [YES];
  return field.kind === 'scale' ? stepsOf(field) : [];
};
export const asks = ({ kind }: WorkflowStep): boolean => kind !== 'heading' && kind !== 'page';

/** The parts to show. One with `when` waits for the answer `is` of a part before it, and a page that is not shown takes its parts with it. */
export function shownOf(fields: readonly FormField[], answers: Answers): FormField[] {
  const before = new Set<string>();
  const shown = new Set<string>();
  let isPageShown = true;
  return fields.filter(({ id, kind, data: { when, is = '' } }) => {
    // One that asks for nothing that stands before it is always there
    const isAsked =
      when === undefined ||
      !before.has(when) ||
      (shown.has(when) && linesOf(answers[when]).includes(is));
    before.add(id);
    if (kind === 'page') isPageShown = isAsked;
    if (!isPageShown || !isAsked) return false;
    shown.add(id);
    return true;
  });
}

export type FormPage = { id: string; title: string; fields: readonly FormField[] };
export function pagesOf(fields: readonly FormField[]): FormPage[] {
  const starts = fields.flatMap(({ kind }, i) => (kind === 'page' ? [i] : []));
  const first: FormPage = { id: 'first', title: '', fields: fields.slice(0, starts[0]) };
  const others = starts.flatMap((at, i): FormPage[] => {
    const start = fields[at];
    return start === undefined
      ? []
      : [{ id: start.id, title: start.text, fields: fields.slice(at + 1, starts[i + 1]) }];
  });
  return [first, ...others].filter((page) => page.fields.length > 0);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s()-]{6,}$/;
/** What to tell who fills it in, or nothing when the answer can stay. */
export function errorOf({ kind, data }: WorkflowStep, answer = ''): string | undefined {
  const { required, least = '', most = '' } = data;
  if (answer.trim() === '')
    return required === 'yes' ? say('Please answer this.', '入力してください。') : undefined;
  if (kind === 'email' && !EMAIL.test(answer))
    return say('Write it like name@example.com.', 'name@example.com の形で入力してください。');
  if (kind === 'phone' && !PHONE.test(answer))
    return say('Write a phone number in digits.', '電話番号を数字で入力してください。');
  if (kind === 'text' || kind === 'long') {
    const { length } = [...answer];
    if (least !== '' && length < Number(least))
      return say(`Write at least ${least} letters.`, `${least} 文字以上で入力してください。`);
    if (most !== '' && length > Number(most))
      return say(`Write at most ${most} letters.`, `${most} 文字以内で入力してください。`);
  }
  if (kind === 'number') {
    if (least !== '' && Number(answer) < Number(least))
      return say(`It is ${least} or more.`, `${least} 以上にしてください。`);
    if (most !== '' && Number(answer) > Number(most))
      return say(`It is ${most} or less.`, `${most} 以下にしてください。`);
  }
  if (kind === 'date') {
    if (least !== '' && answer < least)
      return say(`Not before ${least}.`, `${least} 以降の日付にしてください。`);
    if (most !== '' && answer > most)
      return say(`Not after ${most}.`, `${most} までの日付にしてください。`);
  }
  return undefined;
}

/** What who makes the form has to put right. */
export function problemsOf(steps: readonly WorkflowStep[]): WorkflowProblem[] {
  return steps.flatMap((step, at) => {
    const { id, kind, data } = step;
    const from = steps.slice(0, at).find((one) => one.id === data['when']);
    const isLost =
      data['when'] !== undefined &&
      (from === undefined || !answersOf(from).includes(data['is'] ?? ''));
    return [
      ...(['list', 'one', 'many'].includes(kind) && answersOf(step).length === 0
        ? [{ on: id, text: say('There is nothing to choose from.', '選択肢がありません。') }]
        : []),
      ...(isLost
        ? [
            {
              on: id,
              text: say(
                'It waits for an answer that is not given before it.',
                '「出す条件」の答えが、この項目より前にありません。',
              ),
            },
          ]
        : []),
    ];
  });
}
