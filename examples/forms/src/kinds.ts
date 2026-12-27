/** The kinds of requests that there are, each with its form and its way, and what was sent. */
import {
  diagramFromForm,
  diagramFromWorkflow,
  readDiagram,
  writeDiagram,
  type Diagram,
} from 'meguri/react';

import { FIELDS, firstForm } from './fields';
import { firstFlow, STEPS, type Answers } from './flow';
import { lang, say } from './words';

export type Kind = { id: string; name: string; form: Diagram; flow: Diagram };
/** What was sent, with the form and the flow of that moment: a later change of these is only for the next request. */
export type Sent = Kind & { answers: Answers; approvals: number };
export type Kept = { kinds: readonly Kind[]; sent: readonly Sent[] };

const shortFlow = (): Diagram =>
  diagramFromWorkflow(
    {
      steps: [
        { id: 'start', kind: 'request' },
        { id: 'lead', kind: 'approval', data: { approver: 'lead' } },
        { id: 'done', kind: 'end' },
      ],
      lines: [
        { id: 'line-1', from: 'start', to: 'lead' },
        { id: 'line-2', from: 'lead', to: 'done' },
      ],
    },
    { steps: STEPS, direction: 'down' },
  );
export const newKind = (): Kind => ({
  id: crypto.randomUUID(),
  name: say('New form', '新しいフォーム'),
  form: diagramFromForm([], { steps: FIELDS, columns: 2 }),
  flow: shortFlow(),
});

const FIRST: Kept = {
  kinds: [
    { id: 'expenses', name: say('Expenses', '経費の精算'), form: firstForm, flow: firstFlow },
    {
      id: 'leave',
      name: say('Days off', '休暇の申請'),
      form: diagramFromForm(
        [
          { id: 'from', kind: 'date', text: say('First day', '開始日'), data: { required: 'yes' } },
          { id: 'to', kind: 'date', text: say('Last day', '終了日'), data: { required: 'yes' } },
          { id: 'why', kind: 'long', text: say('Reason', '理由') },
        ],
        { steps: FIELDS, columns: 2 },
      ),
      flow: shortFlow(),
    },
  ],
  sent: [],
};

/** In this browser. To keep them on your server, change these two; what is asked is in one language, so each has its own. */
const PLACE = `forms-${lang}`;
type Written<T> = Omit<T, 'form' | 'flow'> & { form: string; flow: string };
const written = <T extends Kind>(one: T): Written<T> => ({
  ...one,
  form: writeDiagram(one.form),
  flow: writeDiagram(one.flow),
});
async function read<T extends Kind>(one: Written<T>) {
  const [form, flow] = await Promise.all([readDiagram(one.form), readDiagram(one.flow)]);
  return { ...one, form, flow };
}
export async function load(): Promise<Kept> {
  const text = localStorage.getItem(PLACE);
  if (text === null) return FIRST;
  const kept = JSON.parse(text) as { kinds: Written<Kind>[]; sent: Written<Sent>[] };
  const [kinds, sent] = await Promise.all([
    Promise.all(kept.kinds.map((one) => read<Kind>(one))),
    Promise.all(kept.sent.map((one) => read<Sent>(one))),
  ]);
  return { kinds, sent };
}
export function save({ kinds, sent }: Kept): void {
  localStorage.setItem(
    PLACE,
    JSON.stringify({ kinds: kinds.map(written), sent: sent.map(written) }),
  );
}
