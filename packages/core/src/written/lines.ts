/** A text that is read line by line, as most kinds of Mermaid text are. */
import { DiagramError } from '../file/error';

/**
 * The text with spaces for its comments and for what is written before the diagram. Every letter of the rest stands
 * where it was.
 */
export function bare(text: string): string {
  const lines = text
    .replaceAll('\r', ' ')
    .replaceAll(/%%\{[\s\S]*?\}%%/gu, blankOf)
    // What it says to who cannot see it, over several lines
    .replaceAll(/^[^\S\n]*accDescr\s*\{[^}]*\}/gmu, blankOf)
    .split('\n');
  const first = lines.findIndex((line) => line.trim() !== '');
  const end =
    lines[first]?.trim() === '---'
      ? lines.findIndex((line, i) => i > first && line.trim() === '---')
      : -1;
  return lines
    .map((line, i) => ((i >= first && i <= end) || /^\s*%%/u.test(line) ? blankOf(line) : line))
    .join('\n');
}
const blankOf = (text: string): string =>
  text
    .split('\n')
    .map((line) => ' '.repeat(line.length))
    .join('\n');

/** The sign that may end a statement, unless it ends an entity such as `#quot;`. */
export const LAST = /(?<![#&]\w*);$/u;

export const breaksIn = (text: string): number => text.match(/\n/gu)?.length ?? 0;
export const lineAt = (text: string, at: number): number => breaksIn(text.slice(0, at)) + 1;

export const cannotRead = (line: number, text: string): DiagramError =>
  new DiagramError(`line ${String(line)} cannot be read: ${text.trim().slice(0, 80)}`, { line });

/**
 * What a line looks like, and what is done with it. `false` says that it is not for this rule after all,
 * and `null` that nothing can read it.
 */
type Rule = readonly [
  pattern: RegExp,
  read: (found: Readonly<Record<string, string | undefined>>) => unknown,
];

/** Goes through the lines after the first with something on it. The first rule that takes a line reads it. */
export function readLines(text: string, rules: readonly Rule[]): void {
  let isFirst = true;
  text.split('\n').forEach((whole, i) => {
    // One space at a time: the rules have many places for spaces, and would try every way to share out a long run
    const line = whole.replaceAll(/\s+/gu, ' ').trim().replace(LAST, '').trim();
    if (line === '') return;
    if (isFirst) {
      isFirst = false;
      return;
    }
    const found = rules.some(([pattern, read]) => {
      const match = pattern.exec(line);
      const answer = match === null ? false : read(match.groups ?? {});
      if (answer === null) throw cannotRead(i + 1, line);
      return answer !== false;
    });
    if (!found) throw cannotRead(i + 1, line);
  });
}
