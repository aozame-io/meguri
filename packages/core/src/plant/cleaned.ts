/** What is left out of a text of PlantUML before it is read, and what is put into one line. */
import { KINDS } from './kinds';
import { BEGIN, FENCE } from './text';

const blankOf = (text: string): string => text.replaceAll(/[^\n]/gu, '');
/** A text of several lines put into the first of them. The others stay empty. */
const inOne = (head: string, inner: string): string => {
  const lines = inner.split('\n').map((line) => line.trim());
  return `${head} : ${lines.join(String.raw`\n`)}${'\n'.repeat(lines.length)}`;
};
const BLOCKS: readonly RegExp[] = [
  // Comments
  /\/'[\s\S]*?'\//gu,
  /^[^\S\n]*'[^\n]*$/gmu,
  // Looks of all, which are not those of one thing
  /<style>[\s\S]*?<\/style>/giu,
  /^[^\S\n]*skinparam\b[^\n{]*\{[^}]*\}/gimu,
  /^[^\S\n]*(?:(?:left|right|center|top|bottom)[^\S\n]+)*(?<what>legend|title|header|footer)\b[^\n]*\n(?:(?![^\S\n]*end ?\k<what>)[^\n]*\n)*[^\S\n]*end ?\k<what>[^\S\n]*$/gimu,
];
const NOTES =
  /^(?<head>[^\S\n]*(?:\/[^\S\n]*)?(?:floating[^\S\n]+)?(?:[hr]?note|ref)\b(?![^\S\n]*")(?:[^\n:"]|::|"[^"\n]*")*?)[^\S\n]*\n(?<inner>(?:(?![^\S\n]*end ?(?:[hr]?note|ref)\b)[^\n]*\n)*)[^\S\n]*end ?(?:[hr]?note|ref)[^\S\n]*$/gimu;

/** What can say what it is in several lines: `node a [ … ]`, `usecase a as "…"`. */
const TOLD = String.raw`^(?<head>[^\S\n]*(?:participant|${KINDS})\/?)`;
const BRACKETS = new RegExp(
  String.raw`${TOLD}[^\S\n]+(?:(?<name>"[^"\n]*"|[^\s"[]+)[^\S\n]*)?(?<middle>[^\n"[]*?)\[[^\S\n]*\n(?<inner>[^\]]*?)\n[^\S\n]*\](?<tail>[^\n]*)$`,
  'gimu',
);
const QUOTES = new RegExp(
  String.raw`${TOLD}(?<name>[^"\n]*)"(?<inner>[^"\n]*\n[^"]*)"(?<tail>[^\n]*)$`,
  'gimu',
);
/** Such a text as one in quotes, without the lines that only part it. */
function quotedOf(inner: string): string {
  const lines = inner
    .replaceAll(/""(?<text>.+?)""/gu, '$<text>')
    .split('\n')
    .map((line) => line.trim().replace(/^=+[^\S\n]*(?=[^=])/u, ''))
    .filter((line) => !/^(?:--+|==+|__+|\.\.+)$/u.test(line));
  return `"${lines.join(String.raw`\n`).replaceAll('"', '<U+0022>')}"`;
}
const inQuotes = (text: string): string =>
  text
    .replaceAll(
      BRACKETS,
      (
        whole,
        head: string,
        name: string | undefined,
        middle: string,
        inner: string,
        tail: string,
      ) => {
        const said = quotedOf(inner);
        return `${head} ${said}${name === undefined ? '' : ` as ${name}`} ${middle}${tail}${blankOf(whole)}`;
      },
    )
    .replaceAll(
      QUOTES,
      (whole, head: string, name: string, inner: string, tail: string) =>
        `${head}${name}${quotedOf(inner)}${tail}${blankOf(whole)}`,
    );

/** `!define NAME text` and `!$name = "text"` */
function defined(text: string): string {
  const known = [
    ...text.matchAll(
      /^[^\S\n]*!(?:define[^\S\n]+(?<name>\w+)[^\S\n]+(?<value>[^\n]+)|(?<variable>\$\w+)[^\S\n]*\??=[^\S\n]*"?(?<text>[^"\n]*)"?)/gmu,
    ),
  ].map(({ groups }) => ({
    name: groups?.['name'] ?? groups?.['variable'] ?? '',
    value: (groups?.['value'] ?? groups?.['text'] ?? '').trim(),
  }));
  const plain = text.replaceAll(/^[^\S\n]*![^\n]*$/gmu, '');
  return known.reduce(
    (whole, { name, value }) =>
      whole.replaceAll(
        new RegExp(String.raw`(?<![\w$])${name.replace('$', String.raw`\$`)}(?!\w)`, 'gu'),
        () => value,
      ),
    plain,
  );
}

/** The first diagram of a text without comments and looks, with every line where it was, and each note in one line. */
export function cleaned(text: string): string {
  const whole = text
    .replaceAll('\r', '')
    .replace(FENCE, '@startuml')
    .replace(/\n[^\S\n]*```[^\S\n]*\s*$/u, '');
  const start = BEGIN.exec(whole)?.index ?? 0;
  const [inner = ''] = whole
    .slice(start)
    .split(/^[^\S\n]*@end(?:uml|mindmap|wbs|gantt|json|yaml)\b/mu);
  const bare = BLOCKS.reduce((left, block) => left.replaceAll(block, blankOf), inner);
  const notes = inQuotes(defined(bare)).replaceAll(NOTES, (_, head: string, lines: string) =>
    inOne(head, lines.replace(/\n$/u, '')),
  );
  return blankOf(whole.slice(0, start)) + notes;
}
