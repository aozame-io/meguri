/** What the kinds of PlantUML text have in common: what is left out of it, and how a label is written, and looks. */
import type { Color } from '../brands';
import { colorOf } from '../file/color';
import type { SketchLook } from '../written/sketch';
import { labelOf } from '../written/words';

const FENCE = /^\s*```(?:plantuml|puml|uml)[^\S\n]*(?=\n)/iu;
const BEGIN = /^[^\S\n]*@start(?:uml|mindmap|wbs|gantt|json|yaml)\b[^\n]*$/mu;
export const isPlant = (text: string): boolean => FENCE.test(text) || BEGIN.test(text);

/** Every diagram of a file, with the name that stands after its `@startuml`, `@startmindmap` and the like. */
export function diagramsIn(text: string): { name: string | undefined; text: string }[] {
  const found = [
    ...text.matchAll(
      /^[^\S\n]*@start(?<kind>uml|mindmap|wbs|gantt|json|yaml)\b(?<name>[^\n]*)\n[\s\S]*?^[^\S\n]*@end\k<kind>\b/gmu,
    ),
  ].map((match) => {
    const name = (match.groups?.['name'] ?? '').replaceAll('"', '').trim();
    return { name: name === '' ? undefined : name, text: match[0] };
  });
  return found.length === 0 ? [{ name: undefined, text }] : found;
}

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
  /^(?<head>[^\S\n]*(?:\/[^\S\n]*)?(?:floating[^\S\n]+)?(?:[hr]?note|ref)\b[^\n:"]*?)[^\S\n]*\n(?<inner>(?:(?![^\S\n]*end ?(?:[hr]?note|ref)\b)[^\n]*\n)*)[^\S\n]*end ?(?:[hr]?note|ref)[^\S\n]*$/gimu;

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
  const notes = defined(bare).replaceAll(NOTES, (_, head: string, lines: string) =>
    inOne(head, lines.replace(/\n$/u, '')),
  );
  return blankOf(whole.slice(0, start)) + notes;
}

/** Marks for how letters look, which are read, and not drawn. */
const MARKS: readonly (readonly [RegExp, string])[] = [
  [/\\[lr]/gu, String.raw`\n`],
  [/\\t/gu, ' '],
  [/<<(?<text>[^<>]+)>>/gu, '«$<text>»'],
  [/<\/?(?:color|size|back|font|img|plain|s|w)\b[^>]*>/giu, ''],
  [/<[&$:][\w-]+:?>/gu, ''],
  [/\[\[(?<url>[^\]\s{]+)(?:\{[^}]*\})?\s*(?<label>[^\]]*)\]\]/gu, '$<label>'],
  [/\*\*(?<text>\S(?:.*?\S)?)\*\*/gu, '$<text>'],
  [/""(?<text>.+?)""/gu, '$<text>'],
  [/(?<!:)\/\/(?<text>[^\s/](?:.*?[^\s:])?)\/\//gu, '$<text>'],
  [/(?<![\p{L}\p{N}_])__(?<text>\S(?:.*?\S)?)__(?![\p{L}\p{N}_])/gu, '$<text>'],
  [/~~(?<text>\S(?:.*?\S)?)~~/gu, '$<text>'],
];
export const saidIn = (text: string): string =>
  labelOf(
    MARKS.reduce((left, [mark, by]) => left.replaceAll(mark, by), text).replaceAll(
      /<u\+(?<code>[\da-f]{4,5})>/giu,
      (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)),
    ),
  );

/** `red`, `#red`, `#FF0000`, and the first one of `#red-blue`. */
export function colorIn(text: string): Color | undefined {
  const name = /^#?(?<name>[\da-z]+)/iu.exec(text.trim())?.groups?.['name'];
  if (name === undefined) return undefined;
  if (/^(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/iu.test(name)) return `#${name}`;
  return /^[a-z]+$/iu.test(name) ? colorOf(name.toLowerCase()) : undefined;
}
const merged = (looks: readonly SketchLook[]): SketchLook =>
  Object.fromEntries(looks.flatMap((look) => Object.entries(look)));
const WAYS: Readonly<Record<string, SketchLook>> = {
  dashed: { dash: [3, 3] },
  dotted: { dash: [1, 3] },
  bold: { strokeWidth: 2 },
};
/** `#pink;line:red;line.bold;text:blue` for a shape. */
export function lookIn(text = ''): SketchLook {
  const looks = text
    .replace(/^#/u, '')
    .split(';')
    .map((part): SketchLook => {
      const [, name, value = ''] = /^(line|back|text|header)[:.](.*)$/iu.exec(part.trim()) ?? [];
      const color = name === undefined ? colorIn(part) : colorIn(value);
      if (name === undefined || name === 'back') return color === undefined ? {} : { fill: color };
      if (name === 'line') return WAYS[value.toLowerCase()] ?? { stroke: color };
      return name === 'text' ? { color } : {};
    });
  return merged(looks);
}
/** `#red,dashed,thickness=2` for a line. */
export function lineLookIn(text = ''): SketchLook {
  const looks = text.split(/[,;]/u).map((part): SketchLook => {
    const name = part.trim().toLowerCase();
    const width = /^thickness\s?=\s?(?<width>\d+)$/u.exec(name)?.groups?.['width'];
    if (width !== undefined) return { strokeWidth: Number(width) };
    if (name === '' || name === 'hidden' || name === 'plain' || name === 'norank') return {};
    return WAYS[name] ?? { stroke: colorIn(name) };
  });
  return merged(looks);
}

/** Lines about the page and about the looks of all: they are read, and nothing is drawn of them. */
export const PASSED =
  /^(?:(?:left |right |center )?(?:header|footer)|title|caption|scale|hide|show|remove|restore|skinparam|set|allow_?mixing|(?:ignore )?newpage|mainframe|page|autoactivate|url)\b/iu;
