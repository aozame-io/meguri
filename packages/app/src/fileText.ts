/** The text in a file, and what the file has when that text was changed. */
export type Told = {
  readonly text: string;
  /** Why it is only shown: it is not all there, or it is in letters that cannot be written. */
  readonly fixed: 'cut' | 'old' | undefined;
};

/** So much of a file is shown at most: a page with more of it is slow. */
const MOST = 1_000_000;

/** Nothing when it is no text. An old one in Japanese is one too. */
export async function textIn(file: File): Promise<Told | undefined> {
  const bytes = new Uint8Array(await file.slice(0, MOST).arrayBuffer());
  const isCut = file.size > MOST;
  if (bytes.includes(0)) return undefined;
  const read = (['utf8', 'shift_jis'] as const).flatMap((name): Told[] => {
    try {
      // The mark at the start stays: the file has it again when it is saved
      const letters = new TextDecoder(name, { fatal: true, ignoreBOM: true });
      // The last letter of a part can be cut in two
      const text = letters.decode(bytes, { stream: isCut });
      return [{ text, fixed: isCut ? 'cut' : name === 'utf8' ? undefined : 'old' }];
    } catch {
      return [];
    }
  });
  return read[0];
}

const START = '\uFEFF';
const LINE = /[^\r\n]*(?:\r\n|\r|\n|$)/gu;
const linesOf = (text: string): readonly string[] =>
  (text.match(LINE) ?? []).filter((line) => line !== '');
const wordsOf = (line: string): string => line.replace(/[\r\n]+$/u, '');
const endOf = (line: string): string => line.slice(wordsOf(line).length);

const withOneEnd = (text: string): string => text.replaceAll(/\r\n?/gu, '\n');
/** As a field has it: without the mark at the start, and with one kind of end for all lines. */
export const inField = (text: string): string =>
  withOneEnd(text.startsWith(START) ? text.slice(1) : text);

/** How many are the same from the start on. */
const sameOf = (a: readonly string[], b: readonly string[]): number => {
  const first = a.findIndex((line, at) => line !== b[at]);
  return first === -1 ? a.length : first;
};
/** The text for the file. Lines that nobody touched stay as they were to the last byte, and new ones end as the others do. */
export function outOfField(before: string, typed: string): string {
  const mark = before.startsWith(START) ? START : '';
  const old = linesOf(before.slice(mark.length));
  const next = linesOf(typed);
  const plain = old.map(withOneEnd);
  const end = old.map(endOf).find((one) => one !== '') ?? '\n';
  const top = sameOf(next, plain);
  const rest = Math.min(next.length, old.length) - top;
  const below = Math.min(rest, sameOf(next.toReversed(), plain.toReversed()));
  const middle = next
    .slice(top, next.length - below)
    .map((line) => wordsOf(line) + (endOf(line) === '' ? '' : end));
  const body = [...old.slice(0, top), ...middle, ...old.slice(old.length - below)].join('');
  // A line that ends in CR before an empty one that ends in LF would be one line: then all end in the same way
  const isSame = withOneEnd(body) === typed;
  return mark + (isSame ? body : typed.replaceAll('\n', end));
}
