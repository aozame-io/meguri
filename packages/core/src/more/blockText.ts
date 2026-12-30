/** The words of block diagrams: `a["A"]:2 --> b`. Line breaks say nothing in them. */
import { BRACKETS } from '../written/flowForms';
import { quoted } from '../written/saying';
import { labelOf } from '../written/words';
import { linesOf } from './lines';

export const HEADER = /^block(?:-beta)?\b/u;
const WORDS = String.raw`"(?:\x60[^\x60]*\x60|[^"]*)"`;
/** Any of the signs, the longer ones first. */
const anyOf = (signs: readonly string[]): string =>
  [...new Set(signs)]
    .toSorted((a, b) => b.length - a.length)
    .map((sign) => sign.replaceAll(/[()[\]{}\\/]/gu, String.raw`\$&`))
    .join('|');
const OPENS = anyOf(BRACKETS.map(({ open }) => open));
const CLOSES = anyOf(BRACKETS.map(({ close }) => close));
const ID = String.raw`[^([\n\-){}\s<>:=]+`;
const LINK = String.raw`[xo<]?(?:--+[-xo>]|==+[=xo>]|-?\.+-[xo>]?)`;
/** Whatever can stand next, the longer ones first. */
const TOKEN = new RegExp(
  [
    String.raw`(?<look>(?:classDef|class|style)\s[^\n]*)`,
    String.raw`columns\s+(?<columns>auto\b|\d+)`,
    String.raw`(?<space>space(?::(?<spaces>\d+))?)(?![^\s([<:])`,
    String.raw`(?<end>end)(?!\S)`,
    String.raw`(?<link>${LINK})(?!\s*")`,
    String.raw`(?<start>[xo<]?(?:--|==|-\.))\s*(?<text>${WORDS})\s*(?<stop>${LINK})`,
    String.raw`(?<open>block(?!:)(?!\S))`,
    String.raw`(?<group>block:)?(?<id>${ID})(?:(?:(?<left>${OPENS})\s*(?<label>${WORDS})\s*(?<right>${CLOSES}))|<\[\s*(?<arrow>${WORDS})\s*\]>\s*\((?<ways>[a-z,\s]*)\))?(?::(?<size>\d+))?`,
  ].join('|'),
  'duy',
);
export type Token = {
  readonly at: readonly [number, number];
  readonly groups: Readonly<Record<string, string | undefined>>;
  readonly placeOf: (name: string) => readonly [number, number];
};
/** The parts of the text, whatever lines they stand in. */
export function tokensIn(text: string): {
  readonly from: number;
  readonly tokens: readonly Token[];
} {
  const { head, lines, wrong } = linesOf(text, HEADER);
  const tokens = lines.flatMap((line) => {
    const found: Token[] = [];
    let at = 0;
    // oxlint-disable-next-line no-restricted-syntax -- each part begins where the one before it ends
    while (at < line.said.length) {
      TOKEN.lastIndex = at;
      const match = TOKEN.exec(line.said);
      if (match === null || match[0] === '') throw wrong(line);
      const [from] = [line.at[0]];
      const places = match.indices?.groups ?? {};
      found.push({
        at: [from + at, from + at + match[0].trimEnd().length],
        groups: match.groups ?? {},
        placeOf: (name) => {
          const [a = 0, b = 0] = places[name] ?? [];
          return [from + a, from + b];
        },
      });
      at += match[0].length;
      at += /^\s*/u.exec(line.said.slice(at))?.[0].length ?? 0;
    }
    return found;
  });
  return { from: head.at[1], tokens };
}
export const wordsIn = (text: string): string =>
  labelOf(text.replace(/^"`(?<own>[\s\S]*)`"$/u, '"$<own>"'));

/** `-->` with a text on it: `-- "text" -->`. */
export function withText(link: string, label: string): string {
  const start = /^[xo<]?/u.exec(link)?.[0] ?? '';
  const signs = link.includes('=') ? '==' : link.includes('.') ? '-.' : '--';
  return `${start}${signs} ${quoted(label)} ${start === '' ? link : link.slice(1)}`;
}
/** The same text with `a b` and `a --> b` for each `a["A"] --> b`: then each of them can go by itself. */
export function apart(text: string): string {
  const { tokens } = tokensIn(text);
  let next = text;
  const chains: Token[][] = [];
  tokens.forEach((token, i) => {
    const isLink = token.groups['link'] !== undefined || token.groups['stop'] !== undefined;
    if (!isLink) return;
    const [before, after] = [tokens[i - 1], tokens[i + 1]];
    if (before === undefined || after === undefined) return;
    const chain = chains.at(-1);
    if (chain?.at(-1) === before) chain.push(token, after);
    else chains.push([before, token, after]);
  });
  chains.toReversed().forEach((chain) => {
    const [from, to] = [chain[0]?.at[0] ?? 0, chain.at(-1)?.at[1] ?? 0];
    const saidOf = (token: Token | undefined): string =>
      token === undefined ? '' : text.slice(...token.at);
    const nodes = chain.filter((_, i) => i % 2 === 0);
    const indent = /[^\S\n]*$/u.exec(text.slice(0, from))?.[0] ?? '';
    const lines = chain.flatMap((token, i) =>
      i % 2 === 0
        ? []
        : [
            `${chain[i - 1]?.groups['id'] ?? ''} ${saidOf(token)} ${chain[i + 1]?.groups['id'] ?? ''}`,
          ],
    );
    const isPlain =
      nodes.every((token) => saidOf(token) === token.groups['id']) && nodes.length === 2;
    if (!isPlain)
      next = `${next.slice(0, from)}${nodes.map(saidOf).join(' ')}\n${lines.map((one) => `${indent}${one}`).join('\n')}${next.slice(to)}`;
  });
  return next;
}
