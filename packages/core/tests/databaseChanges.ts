/** Changes in the drawing of a database, and what they do to its text. */
import { plain } from '../src/model';
import { told, type Told } from './toldEditor';

/** Chooses the first shape whose text begins so, behind its keys. */
export function choose({ things, editor }: Told, start: string): string {
  const found = things().find(
    (one) =>
      one.kind === 'shape' &&
      plain(one.text)
        .replace(/^.*? {2}(?=\S)/u, (keys) => (/^[A-Z\d., ]+$/u.test(keys) ? '' : keys))
        .startsWith(start),
  );
  if (found === undefined) throw new Error(`nothing says ${start}`);
  editor.select([found.id]);
  return found.id;
}
/** The lines that a change takes from the text (`-`), and those that it puts there (`+`). */
export function changes(text: string, change: (all: Told) => void): string[] {
  const all = told(text);
  change(all);
  const [before, after] = [text.split('\n'), all.text().split('\n')];
  const only = (own: readonly string[], others: readonly string[], sign: string): string[] =>
    own.filter((line) => !others.includes(line)).map((line) => `${sign} ${line.trim()}`);
  return [...only(before, after, '-'), ...only(after, before, '+')];
}
