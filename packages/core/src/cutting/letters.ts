/** The letters that a drawing writes in a font. */
import type { FontFile } from '../fontFile';
import { plain, type Diagram, type Thing } from '../model';
import { familyOf } from '../shapes/place';
import { saidOf } from '../shapes/saying';

/** What stands in a drawing without being typed: spaces, numbers of lists and labels, and the end of a text that is cut off. */
const ALWAYS = ' 0123456789.,-%…•';

export const pointsOf = (text: string): number[] =>
  Array.from(text, (letter) => letter.codePointAt(0) ?? 0);
const has = (family: string | undefined, name: string): boolean =>
  family?.toLowerCase().includes(name.toLowerCase()) === true;
/** All letters of a font by its name, each once, and the forms of letters that are asked for. Without a text, no letter. */
export function lettersIn(
  { pages }: Diagram,
  name: string,
): { readonly letters: string; readonly forms: readonly string[] } {
  const written: string[] = [];
  const forms: string[] = [];
  const read = (thing: Thing, text: Thing['text']): void => {
    if (thing.kind === 'layer') return;
    const { family, letterForms = '' } = thing.textLook;
    const isAll = has(family, name);
    const own = text.filter((run) => (run.family === undefined ? isAll : has(run.family, name)));
    if (own.length === 0 && !isAll) return;
    const chart = thing.kind === 'shape' && isAll ? JSON.stringify(thing.chart) : undefined;
    const said = `${plain(own)}${chart ?? ''}`;
    if (said === '') return;
    // Its look can write it in capitals or in small letters
    written.push(said, said.toUpperCase(), said.toLowerCase());
    forms.push(...letterForms.split(' ').filter((form) => /^\w{4}$/u.test(form)));
  };
  pages.forEach((page) => {
    const family = familyOf(page.things);
    page.things.forEach((thing) => read(thing, saidOf(family, page, thing)?.text ?? thing.text));
  });
  if (written.length === 0) return { letters: '', forms: [] };
  const points = new Set(pointsOf(`${ALWAYS}${written.join('')}`.replaceAll(/\p{Cc}/gu, '')));
  const letters = [...points].toSorted((a, b) => a - b).map((point) => String.fromCodePoint(point));
  return { letters: letters.join(''), forms: [...new Set(forms)] };
}
/** What is written in the drawing, but is not in a font that came with a part of its letters only. */
export function lettersMissing(diagram: Diagram, { family, letters }: FontFile): string {
  if (letters === undefined) return '';
  const known = new Set(pointsOf(`${ALWAYS}${letters}`));
  return pointsOf(lettersIn(diagram, family).letters)
    .filter((point) => !known.has(point))
    .map((point) => String.fromCodePoint(point))
    .join('');
}
