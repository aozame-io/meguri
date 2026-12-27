/** The form and what was filled in, in this browser. To keep them on your server, change `load` and `save`. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/react';

import type { Board } from './board';
import type { Answers } from './form';
import { TEMPLATES } from './templates';
import { lang } from './words';

/** With the form of that moment: a later change of the form is only for the next one. */
export type Entry = { id: string; at: number; form: Diagram; answers: Answers };
export type Kept = {
  title: string;
  form: Diagram;
  /** For the printer. Left out until somebody changes it: then it goes by the form. */
  sheet: Diagram | undefined;
  /** Left out until somebody changes one, as the sheet. */
  boards: readonly Board[] | undefined;
  entries: readonly Entry[];
};
type Written = {
  title: string;
  form: string;
  sheet?: string | undefined;
  boards?: readonly Board[] | undefined;
  entries: (Omit<Entry, 'form'> & { form: string })[];
};

// What is asked is in one language, so each has its own
const PLACE = `form-maker-${lang}`;

export async function load(): Promise<Kept> {
  const text = localStorage.getItem(PLACE);
  if (text === null) {
    const { title, make } = TEMPLATES[0];
    return { title, form: make(), sheet: undefined, boards: undefined, entries: [] };
  }
  // What the first version kept has no title
  const { title = TEMPLATES[0].title, form, sheet, boards, entries } = JSON.parse(text) as Written;
  const [now, ...forms] = await Promise.all(
    [form, ...entries.map((one) => one.form)].map((file) => readDiagram(file)),
  );
  if (now === undefined) throw new Error('no form was kept');
  return {
    title,
    form: now,
    sheet: sheet === undefined ? undefined : await readDiagram(sheet),
    boards,
    entries: entries.map((one, i) => ({ ...one, form: forms[i] ?? now })),
  };
}
export function save({ title, form, sheet, boards, entries }: Kept): void {
  const written: Written = {
    title,
    form: writeDiagram(form),
    sheet: sheet && writeDiagram(sheet),
    boards,
    entries: entries.map((one) => ({ ...one, form: writeDiagram(one.form) })),
  };
  localStorage.setItem(PLACE, JSON.stringify(written));
}
