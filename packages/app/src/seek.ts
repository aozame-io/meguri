/** Finding a drawing in the list, by its name and by what is written in it. */

const folded = (text: string): string => text.normalize('NFKC').toLowerCase();
const LETTERS: ReadonlyMap<string, string> = new Map([
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['amp', '&'],
]);
/** Every key would look through all pictures anew. */
const written = new Map<string, string>();
const MOST = 1000;

const textOf = (picture: string): string =>
  picture
    .replaceAll(/<style[^>]*>[^<]*<\/style>/gu, '')
    .replaceAll('</g>', '\n')
    .replaceAll(/<[^>]*>/gu, '')
    .replaceAll(/&(lt|gt|quot|amp);/gu, (whole, name: string) => LETTERS.get(name) ?? whole);

/** So many letters tell one drawing from another. */
const SHORT = 24;
/** The first that is written in a small picture, to know a drawing by that has no name. */
export function firstIn(picture: string | undefined): string | undefined {
  const line = textOf(picture ?? '')
    .split('\n')
    .map((one) => one.trim())
    .find((one) => one !== '');
  if (line === undefined) return undefined;
  const letters = Array.from(new Intl.Segmenter().segment(line), ({ segment }) => segment);
  return letters.length > SHORT ? `${letters.slice(0, SHORT).join('')}…` : line;
}

/** What is written in a small picture. A line that is broken goes on without a gap: in Japanese that is within a word. */
export function writtenIn(picture: string): string {
  const known = written.get(picture);
  if (known !== undefined) return known;
  const text = folded(textOf(picture)).replaceAll(/[^\S\n]+/gu, '');
  if (written.size >= MOST) written.clear();
  written.set(picture, text);
  return text;
}

/** Whether every word that is looked for is in the name or in the drawing. */
export function isFound(sought: string, name: string, picture: string | undefined): boolean {
  const words = folded(sought).split(/\s+/u).filter(Boolean);
  if (words.length === 0) return true;
  const [title, text] = [folded(name), picture === undefined ? '' : writtenIn(picture)];
  return words.every((word) => title.includes(word) || text.includes(word));
}
