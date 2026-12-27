/** The form and what was filled in, in this browser. To keep them on your server, change `load` and `save`. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/react';

import type { Answers } from './form';
import { TEMPLATES } from './templates';
import { lang } from './words';

/** With the form of that moment: a later change of the form is only for the next one. */
export type Entry = { id: string; at: number; form: Diagram; answers: Answers };
export type Kept = { form: Diagram; entries: readonly Entry[] };
type Written = { form: string; entries: (Omit<Entry, 'form'> & { form: string })[] };

// What is asked is in one language, so each has its own
const PLACE = `form-maker-${lang}`;

export async function load(): Promise<Kept> {
  const text = localStorage.getItem(PLACE);
  if (text === null) return { form: TEMPLATES[0].make(), entries: [] };
  const { form, entries } = JSON.parse(text) as Written;
  const [now, ...forms] = await Promise.all(
    [form, ...entries.map((one) => one.form)].map((file) => readDiagram(file)),
  );
  if (now === undefined) throw new Error('no form was kept');
  return { form: now, entries: entries.map((one, i) => ({ ...one, form: forms[i] ?? now })) };
}
export function save({ form, entries }: Kept): void {
  const written: Written = {
    form: writeDiagram(form),
    entries: entries.map((one) => ({ ...one, form: writeDiagram(one.form) })),
  };
  localStorage.setItem(PLACE, JSON.stringify(written));
}
